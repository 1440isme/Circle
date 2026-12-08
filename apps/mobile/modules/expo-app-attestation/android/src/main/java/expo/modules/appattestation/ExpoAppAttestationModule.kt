package expo.modules.appattestation

import com.google.android.gms.tasks.Tasks
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.StandardIntegrityManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Play Integrity (standard API) bridge for app attestation (issue #251).
 *
 * The backend issues a single-use challenge nonce; the app binds it as
 * the integrity request hash, and Google's servers decode and judge
 * the token. Nothing about the device or app is asserted by this code —
 * it only transports Google's signed verdict.
 */
class ExpoAppAttestationModule : Module() {
  private var tokenProvider: StandardIntegrityManager.StandardIntegrityTokenProvider? = null

  override fun definition() = ModuleDefinition {
    Name("ExpoAppAttestation")

    Function("isSupported") {
      // Play Integrity ships with Play services; a definitive answer is
      // only available when prepare is attempted, which surfaces errors.
      true
    }

    AsyncFunction("prepareIntegrityProvider") { cloudProjectNumber: Long ->
      val context = appContext.reactContext
        ?: throw CodedException("NO_CONTEXT", "React context is not available", null)
      val manager = IntegrityManagerFactory.createStandard(context)
      val request = StandardIntegrityManager.PrepareIntegrityTokenProviderRequest.builder()
        .setCloudProjectNumber(cloudProjectNumber)
        .build()
      tokenProvider = Tasks.await(manager.prepareIntegrityTokenProvider(request))
      null
    }

    AsyncFunction("requestIntegrityToken") { requestHash: String ->
      val provider = tokenProvider
        ?: throw CodedException(
          "PROVIDER_NOT_READY",
          "prepareIntegrityProvider must complete before requesting a token",
          null
        )
      val request = StandardIntegrityManager.StandardIntegrityTokenRequest.builder()
        .setRequestHash(requestHash)
        .build()
      val response = Tasks.await(provider.request(request))
      response.token()
    }
  }
}
