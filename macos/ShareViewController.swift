import AppKit
import UniformTypeIdentifiers

@MainActor
final class ShareViewController: NSViewController {
    private let progress = NSProgressIndicator()
    private let status = NSTextField(wrappingLabelWithString: "Preparing recording…")
    private lazy var send = NSButton(title: "Import recording", target: self, action: #selector(importRecording))
    private lazy var close = NSButton(title: "Cancel", target: self, action: #selector(closeShare))
    private var memo: VoiceMemo?
    private var preparing = false
    private var completed = false

    override func loadView() {
        let container = NSView(frame: NSRect(x: 0, y: 0, width: 400, height: 152))
        view = container
        preferredContentSize = container.frame.size

        let heading = NSTextField(labelWithString: "Project Action")
        heading.font = .systemFont(ofSize: 20, weight: .semibold)

        status.maximumNumberOfLines = 0
        status.setAccessibilityElement(true)
        progress.style = .spinning
        progress.controlSize = .small
        progress.isDisplayedWhenStopped = false
        send.bezelStyle = .rounded
        send.keyEquivalent = "\r"
        send.isEnabled = false
        close.bezelStyle = .rounded
        close.keyEquivalent = "\u{1b}"

        let actions = NSStackView(views: [progress, close, send])
        actions.alignment = .centerY
        actions.spacing = 8
        let content = NSStackView(views: [heading, status, actions])
        content.orientation = .vertical
        content.alignment = .leading
        content.spacing = 12
        content.setCustomSpacing(16, after: status)
        content.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(content)
        NSLayoutConstraint.activate([
            content.leadingAnchor.constraint(equalTo: container.leadingAnchor, constant: 20),
            content.trailingAnchor.constraint(equalTo: container.trailingAnchor, constant: -20),
            content.topAnchor.constraint(equalTo: container.topAnchor, constant: 18),
            content.bottomAnchor.constraint(equalTo: container.bottomAnchor, constant: -14),
            status.widthAnchor.constraint(equalTo: content.widthAnchor),
            actions.trailingAnchor.constraint(equalTo: content.trailingAnchor)
        ])
    }

    override func viewDidAppear() {
        super.viewDidAppear()
        guard !preparing, let context = extensionContext else { return }
        preparing = true
        let providers = context.inputItems.compactMap { ($0 as? NSExtensionItem)?.attachments }.flatMap { $0 }
        guard let provider = providers.first(where: { $0.audioType != nil })
            ?? providers.first(where: { $0.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) }) else {
            show("Choose an audio recording in Voice Memos.")
            return
        }

        progress.startAnimation(nil)
        Task {
            do {
                memo = try await provider.voiceMemo()
                show("Recording ready to import into Project Action.")
            } catch {
                show(error.localizedDescription)
            }
        }
    }

    @objc private func importRecording() {
        guard let memo else { return }
        send.isEnabled = false
        close.isEnabled = false
        status.stringValue = "Importing recording…"
        progress.startAnimation(nil)
        Task {
            do {
                let receipt = try await MemoUpload().send(memo)
                completed = true
                show(receipt.duplicates > 0
                    ? "This recording is already in Project Action."
                    : "Recording saved. Its suggestions will appear in the Review inbox after processing.")
            } catch let error as URLError where [.cannotConnectToHost, .cannotFindHost, .networkConnectionLost].contains(error.code) {
                show("Open Project Action and make sure its local server is running, then retry.")
            } catch {
                show(error.localizedDescription)
            }
        }
    }

    private func show(_ message: String) {
        progress.stopAnimation(nil)
        status.stringValue = message
        close.isEnabled = true
        if completed {
            close.title = "Done"
            close.keyEquivalent = "\r"
            send.isHidden = true
        } else {
            send.isEnabled = memo != nil
        }
        NSAccessibility.post(element: status, notification: .announcementRequested, userInfo: [
            .announcement: message,
            .priority: NSAccessibilityPriorityLevel.medium.rawValue
        ])
    }

    @objc private func closeShare() {
        if completed {
            extensionContext?.completeRequest(returningItems: [])
        } else {
            extensionContext?.cancelRequest(withError: CocoaError(.userCancelled))
        }
    }
}

private extension NSItemProvider {
    var audioType: UTType? {
        registeredTypeIdentifiers.compactMap(UTType.init).first { $0.conforms(to: .audio) || $0 == .mpeg4Movie }
    }

    func voiceMemo() async throws -> VoiceMemo {
        var failure: Error = MemoError.unsupported
        let type = audioType
        // The share sheet supplies the accessible Voice Memos copy as a file URL.
        let preferredTypes = [hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) ? .fileURL : nil, type]
        for representation in preferredTypes.compactMap({ $0 }) {
            do {
                if let memo = try await memoItem(type: representation) { return memo }
            } catch MemoError.tooLarge {
                throw MemoError.tooLarge
            } catch {
                failure = error
            }
        }
        guard let type else { throw failure }

        let name = suggestedName
        return try await withCheckedThrowingContinuation { continuation in
            _ = loadFileRepresentation(forTypeIdentifier: type.identifier) { url, error in
                continuation.resume(with: Result {
                    guard let url else { throw error ?? MemoError.unsupported }
                    return try VoiceMemo(file: url, suggestedName: name, type: type)
                })
            }
        }
    }

    private func memoItem(type: UTType) async throws -> VoiceMemo? {
        let name = suggestedName
        return try await withCheckedThrowingContinuation { continuation in
            loadItem(forTypeIdentifier: type.identifier, options: nil) { item, error in
                continuation.resume(with: Result {
                    if let error { throw error }
                    let data = item as? Data
                    if type == .fileURL {
                        let url = item as? URL ?? data.flatMap { URL(dataRepresentation: $0, relativeTo: nil) }
                        return try url.map { try Self.readMemo($0, name: name, type: type) }
                    }
                    if let url = item as? URL { return try Self.readMemo(url, name: name, type: type) }
                    if let data { return try VoiceMemo(data: data, suggestedName: name, type: type) }
                    return nil
                })
            }
        }
    }

    private static func readMemo(_ url: URL, name: String?, type: UTType) throws -> VoiceMemo {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }

        var coordinationError: NSError?
        var result: Result<VoiceMemo, Error>?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinationError) { readable in
            result = Result { try VoiceMemo(file: readable, suggestedName: name, type: type) }
        }
        if let result { return try result.get() }
        if let coordinationError { throw coordinationError }
        throw MemoError.unsupported
    }
}
