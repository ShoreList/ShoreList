import SwiftUI
import Capacitor

/// The app's root: the system tab bar, which hosts the one Capacitor web view.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> UITabBarController {
        ShoreTabController()
    }

    public func updateUIViewController(_ vc: UITabBarController, context: Context) {}
}
