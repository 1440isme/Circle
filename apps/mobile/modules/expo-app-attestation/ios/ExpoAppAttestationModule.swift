import CryptoKit
import DeviceCheck
import
ExpoModulesCore

/**
 * App Attest bridge for app attestation (issue #251).
 *
 * The backend issues a single-use challenge nonce; clientDataHash is
 * SHA-256 of that nonce, so both the one-time attestation object and
 * every later assertion are bound to exactly one server challenge.
 */
public class ExpoAppAttestationModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoAppAttestation")

    Function("isSupported") {
      DCAppAttestService.shared.isSupported
    }

    AsyncFunction("generateKey") { (promise: Promise) in
      DCAppAttestService.shared.generateKey { keyId, error in
        if let error {
          promise.reject(AppAttestException(error))
        } else if let keyId {
          promise.resolve(keyId)
        } else {
          promise.reject(AppAttestException(nil))
        }
      }
    }

    AsyncFunction("attestKey") { (keyId: String, nonce: String, promise: Promise) in
      let clientDataHash = Data(SHA256.hash(data: Data(nonce.utf8)))
      DCAppAttestService.shared.attestKey(keyId, clientDataHash: clientDataHash) { attestation, error in
        if let error {
          promise.reject(AppAttestException(error))
        } else if let attestation {
          promise.resolve(attestation.base64EncodedString())
        } else {
          promise.reject(AppAttestException(nil))
        }
      }
    }

    AsyncFunction("generateAssertion") { (keyId: String, nonce: String, promise: Promise) in
      let clientDataHash = Data(SHA256.hash(data: Data(nonce.utf8)))
      DCAppAttestService.shared.generateAssertion(keyId, clientDataHash: clientDataHash) { assertion, error in
        if let error {
          promise.reject(AppAttestException(error))
        } else if let assertion {
          promise.resolve(assertion.base64EncodedString())
        } else {
          promise.reject(AppAttestException(nil))
        }
      }
    }
  }
}

final class AppAttestException: Exception {
  private let underlying: Error?

  init(_ underlying: Error?) {
    self.underlying = underlying
    super.init()
  }

  override var code: String {
    "APP_ATTEST_ERROR"
  }

  override var reason: String {
    underlying?.localizedDescription ?? "App Attest request failed"
  }
}
