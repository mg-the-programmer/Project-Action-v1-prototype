import SwiftUI

@main
struct ProjectActionApp: App {
    var body: some Scene {
        Window("Project Action", id: "share-setup") {
            VStack(alignment: .leading, spacing: 14) {
                Text("Import from Voice Memos")
                    .font(.title2.weight(.semibold))
                Text("In Voice Memos, select a recording and choose Share → Project Action. Click Import recording to send it to your Review inbox.")
                    .fixedSize(horizontal: false, vertical: true)
                Link("Open Project Action", destination: URL(string: "http://127.0.0.1:3000/import")!)
            }
            .padding(24)
            .frame(width: 400, alignment: .leading)
        }
        .windowResizability(.contentSize)
    }
}
