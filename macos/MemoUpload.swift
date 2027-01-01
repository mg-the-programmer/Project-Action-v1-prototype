import Foundation
import UniformTypeIdentifiers

struct VoiceMemo: Sendable {
    static let maximumSize = 50 * 1024 * 1024
    private static let formats: Set<String> = ["m4a", "mp3", "mp4", "wav", "webm", "ogg", "flac"]

    let name: String
    let mimeType: String
    let data: Data

    init(file: URL, suggestedName: String? = nil, type: UTType? = nil) throws {
        guard file.isFileURL else { throw MemoError.unsupported }
        let attributes = try file.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey])
        guard attributes.isRegularFile == true, let size = attributes.fileSize else { throw MemoError.unsupported }
        guard size <= Self.maximumSize else { throw MemoError.tooLarge }

        let fallbackName = file.deletingPathExtension().lastPathComponent
        try self.init(data: Data(contentsOf: file), suggestedName: suggestedName ?? fallbackName,
                      type: type, fileExtension: file.pathExtension)
    }

    init(data: Data, suggestedName: String?, type: UTType?, fileExtension: String = "") throws {
        guard !data.isEmpty else { throw MemoError.empty }
        guard data.count <= Self.maximumSize else { throw MemoError.tooLarge }

        let ext = fileExtension.lowercased()
        let format = Self.formats.contains(ext) ? ext : type?.preferredFilenameExtension ?? ""
        guard Self.formats.contains(format) else { throw MemoError.unsupported }

        var title = suggestedName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "Voice Memo"
        if title.lowercased().hasSuffix("." + format) {
            title.removeLast(format.count + 1)
        }
        let separators = CharacterSet.controlCharacters.union(CharacterSet(charactersIn: "\"/\\"))
        let safeTitle = title.components(separatedBy: separators).joined(separator: " ").trimmingCharacters(in: .whitespaces)
        name = (safeTitle.isEmpty ? "Voice Memo" : String(safeTitle.prefix(260))) + "." + format
        mimeType = UTType(filenameExtension: format)?.preferredMIMEType ?? "application/octet-stream"
        self.data = data
    }
}

enum MemoError: LocalizedError {
    case unsupported, empty, tooLarge, invalidResponse, rejected(String)

    var errorDescription: String? {
        switch self {
        case .unsupported: "Choose an audio recording in Voice Memos."
        case .empty: "This recording is empty."
        case .tooLarge: "The recording exceeds the 50 MB upload limit."
        case .invalidResponse: "Project Action returned an unexpected response."
        case let .rejected(message): message
        }
    }
}

struct MemoUpload {
    static let endpoint = URL(string: "http://127.0.0.1:8000/api/upload")!

    struct Receipt: Decodable {
        struct Source: Decodable { let id: String }
        let sources: [Source]
        let duplicates: Int
    }

    private struct Failure: Decodable { let detail: String }

    func send(_ memo: VoiceMemo, to endpoint: URL = Self.endpoint) async throws -> Receipt {
        let boundary = "ProjectAction-" + UUID().uuidString
        let start = [
            "--\(boundary)", "Content-Disposition: form-data; name=\"mode\"", "", "historical",
            "--\(boundary)", "Content-Disposition: form-data; name=\"files\"; filename=\"\(memo.name)\"",
            "Content-Type: \(memo.mimeType)", "", "",
        ].joined(separator: "\r\n")
        let close = "\r\n--\(boundary)--\r\n"
        var body = Data()
        body.reserveCapacity(start.utf8.count + memo.data.count + close.utf8.count)
        body.append(contentsOf: start.utf8)
        body.append(memo.data)
        body.append(contentsOf: close.utf8)

        var request = URLRequest(url: endpoint, timeoutInterval: 90)
        request.httpMethod = "POST"
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")

        let session = URLSession(configuration: .ephemeral, delegate: LocalRedirectPolicy(), delegateQueue: nil)
        defer { session.finishTasksAndInvalidate() }
        let (data, response) = try await session.upload(for: request, from: body)
        guard let http = response as? HTTPURLResponse else { throw MemoError.invalidResponse }
        guard http.statusCode == 201 else {
            let error = try? JSONDecoder().decode(Failure.self, from: data)
            throw MemoError.rejected(error?.detail ?? "Project Action could not import the recording (\(http.statusCode)).")
        }
        guard let receipt = try? JSONDecoder().decode(Receipt.self, from: data), !receipt.sources.isEmpty else {
            throw MemoError.invalidResponse
        }
        return receipt
    }
}

private final class LocalRedirectPolicy: NSObject, URLSessionTaskDelegate {
    func urlSession(
        _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}
