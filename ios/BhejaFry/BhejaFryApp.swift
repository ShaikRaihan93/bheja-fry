import SwiftUI

@main
struct BhejaFryApp: App {
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color("Background").ignoresSafeArea()
                WebAppView()   // below the status bar, down to the bottom edge; the web view handles the keyboard
                    .ignoresSafeArea(.container, edges: .bottom)
                    .ignoresSafeArea(.keyboard)
            }
        }
    }
}
