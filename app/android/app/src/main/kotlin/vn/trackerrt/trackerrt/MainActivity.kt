package vn.trackerrt.trackerrt

import android.os.Build
import android.os.CancellationSignal
import android.os.SystemClock
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.PrepareGetCredentialResponse
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.Executor

/**
 * Sign in with Google inside the app (Credential Manager): Google's own account sheet opens over the app and hands back
 * an ID token for the server, no browser. It needs an Android OAuth client (package name + SHA-1 of the signing key) in
 * the Google Cloud project of the web client id; see docs/DEPLOY.md. Errors go back to Dart, which then signs in on
 * the website instead.
 */
class MainActivity : FlutterActivity() {
    private val credentials by lazy { CredentialManager.create(this) }
    private val main = Executor { runOnUiThread(it) }

    // Android 14+: the account sheet prepared ahead of the tap (see warmUp)
    private var prepared: PrepareGetCredentialResponse.PendingGetCredentialHandle? = null
    private var preparedAt = 0L

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "vn.trackerrt/google").setMethodCallHandler { call, result ->
            when (call.method) {
                "signIn" -> {
                    val clientId = call.argument<String>("clientId")
                    if (clientId.isNullOrBlank()) result.error("failed", "no client id", null) else signIn(clientId, result, sheet = true)
                }
                "warmUp" -> {
                    call.argument<String>("clientId")?.takeIf { it.isNotBlank() }?.let { warmUp(it) }
                    result.success(null)
                }
                "signOut" -> signOut(result)
                else -> result.notImplemented()
            }
        }
    }

    private fun request(clientId: String, sheet: Boolean): GetCredentialRequest {
        val option = if (sheet) GetGoogleIdOption.Builder().setServerClientId(clientId).setFilterByAuthorizedAccounts(false).build()
            else GetSignInWithGoogleOption.Builder(clientId).build()
        return GetCredentialRequest.Builder().addCredentialOption(option).build()
    }

    // Google needs a moment to find the accounts before its sheet can open; on Android 14+ that can happen ahead of the tap.
    // Only a head start: when it fails, or the handle has gone stale, signIn goes the ordinary way.
    private fun warmUp(clientId: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return
        if (prepared != null && SystemClock.elapsedRealtime() - preparedAt < PREPARED_MS) return
        runCatching {
            credentials.prepareGetCredentialAsync(request(clientId, sheet = true), CancellationSignal(), main,
                object : CredentialManagerCallback<PrepareGetCredentialResponse, GetCredentialException> {
                    override fun onResult(response: PrepareGetCredentialResponse) {
                        prepared = response.pendingGetCredentialHandle
                        preparedAt = SystemClock.elapsedRealtime()
                    }

                    override fun onError(e: GetCredentialException) {
                        prepared = null
                    }
                })
        }
    }

    // First the sheet with the Google accounts already on the phone; when it has none (or Google holds the sheet back
    // after it was dismissed a few times), the full "Sign in with Google" screen, which can also add an account.
    private fun signIn(clientId: String, result: MethodChannel.Result, sheet: Boolean) {
        val handle = if (sheet) prepared else null
        prepared = null
        val callback = object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
            override fun onResult(response: GetCredentialResponse) {
                val c = response.credential
                if (c.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL && c.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_SIWG_CREDENTIAL) {
                    return result.error("failed", "unexpected credential ${c.type}", null)
                }
                runCatching { GoogleIdTokenCredential.createFrom(c.data).idToken }
                    .onSuccess { result.success(it) }
                    .onFailure { result.error("failed", it.message, null) }
            }

            override fun onError(e: GetCredentialException) = when {
                e is GetCredentialCancellationException -> result.error("cancelled", e.message, null)
                handle != null -> signIn(clientId, result, sheet = true)
                e is NoCredentialException && sheet -> signIn(clientId, result, sheet = false)
                else -> result.error("failed", e.message ?: e.type, null)
            }
        }
        if (handle != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            credentials.getCredentialAsync(this, handle, CancellationSignal(), main, callback)
        } else {
            credentials.getCredentialAsync(this, request(clientId, sheet), CancellationSignal(), main, callback)
        }
    }

    // signed out on this phone: Google forgets which account the app used
    private fun signOut(result: MethodChannel.Result) {
        prepared = null
        credentials.clearCredentialStateAsync(ClearCredentialStateRequest(), CancellationSignal(), main,
            object : CredentialManagerCallback<Void?, ClearCredentialException> {
                override fun onResult(response: Void?) = result.success(null)
                override fun onError(e: ClearCredentialException) = result.success(null)
            })
    }

    private companion object {
        /** A prepared sheet is used for this long, then prepared again. */
        const val PREPARED_MS = 4 * 60_000L
    }
}
