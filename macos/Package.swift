// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "BoraflyBar",
    platforms: [.macOS(.v13)],
    targets: [
        .executableTarget(name: "BoraflyBar", path: "Sources/BoraflyBar")
    ]
)
