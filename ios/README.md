# Bheja Fry for iPhone

A small SwiftUI app (iOS 16+) around the web app in `src/main/resources/static`, which is copied into the app at build time.
Games and the Arcade load from the phone; `/api` calls go to the Bheja Fry server.

- Server address and signing team: create `ios/Config/Local.xcconfig` (ignored by git), see `Config/App.xcconfig`.
- Plain `http` works only for a server on the local network. A hosted server needs `https`.
- Google sign-in is hidden, because Google blocks its web button inside apps. Email and phone sign-in work.

```sh
xcodebuild -project ios/BhejaFry.xcodeproj -scheme BhejaFry -destination 'generic/platform=iOS Simulator' build
```
