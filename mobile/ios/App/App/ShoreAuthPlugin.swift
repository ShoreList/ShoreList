import Foundation
import AuthenticationServices
import Capacitor

/// Sign in with Apple through Apple's own AuthenticationServices framework.
/// Returns only the identity token, which the ShoreList API verifies. No name
/// or email is requested, because reviews store only a salted hash of the account.
@objc(ShoreAuthPlugin)
public class ShoreAuthPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "ShoreAuthPlugin"
    public let jsName = "ShoreAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signInWithApple", returnType: CAPPluginReturnPromise),
    ]

    private var pending: CAPPluginCall?

    @objc func signInWithApple(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.pending != nil { return call.reject("A sign-in is already open") }
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = []
            if let nonce = call.getString("nonce"), !nonce.isEmpty { request.nonce = nonce }
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            self.pending = call
            controller.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.webView?.window ?? ASPresentationAnchor()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        defer { pending = nil }
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = credential.identityToken,
              let token = String(data: data, encoding: .utf8) else {
            pending?.reject("Apple did not return a sign-in token")
            return
        }
        pending?.resolve(["identityToken": token])
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        defer { pending = nil }
        if (error as? ASAuthorizationError)?.code == .canceled {
            pending?.reject("Sign-in was cancelled", "CANCELLED")
        } else {
            pending?.reject(error.localizedDescription)
        }
    }
}
