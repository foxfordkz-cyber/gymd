package io.github.foxfordkz_cyber.gymd

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.security.ProviderException
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val CIPHER = "AES/GCM/NoPadding"
private const val IV = 12

/**
 * The key of Gymd, encrypted with a second key that never leaves the Android Keystore. A copy of the file
 * is worth nothing on another phone.
 */
class Memory(context: Context, private val lock: (fresh: Boolean) -> SecretKey = ::phoneLock) {
    private val kept = context.getSharedPreferences("gymd", Context.MODE_PRIVATE)

    /** Null also when the phone has lost its own key. Then the person connects once more. */
    val key: String?
        get() = kept.getString("key", null)?.let { sealed ->
            try {
                val bytes = Base64.getDecoder().decode(sealed)
                val cipher = Cipher.getInstance(CIPHER)
                cipher.init(Cipher.DECRYPT_MODE, lock(false), GCMParameterSpec(128, bytes, 0, IV))
                String(cipher.doFinal(bytes, IV, bytes.size - IV))
            } catch (_: GeneralSecurityException) {
                null
            } catch (_: ProviderException) {
                null
            }
        }

    /** The server has thrown the last key out. */
    val refused: Boolean get() = kept.getBoolean("refused", false)

    fun connect(key: String) {
        val sealed = try {
            seal(key, lock(false))
        } catch (_: Exception) {
            // An update of the phone can leave its own key unusable. A new one opens nothing old.
            seal(key, lock(true))
        }
        kept.edit().putString("key", sealed).remove("refused").apply()
    }

    private fun seal(key: String, lock: SecretKey): String {
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.ENCRYPT_MODE, lock)
        return Base64.getEncoder().encodeToString(cipher.iv + cipher.doFinal(key.toByteArray()))
    }

    /** Forgets this key only: a new one may have arrived while the old one was on its way. */
    fun refuse(key: String) {
        if (this.key == key) kept.edit().remove("key").putBoolean("refused", true).apply()
    }
}

private fun phoneLock(fresh: Boolean): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    if (!fresh) (store.getKey("gymd", null) as? SecretKey)?.let { return it }
    val purposes = KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    val spec = KeyGenParameterSpec.Builder("gymd", purposes)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        .apply { init(spec) }
        .generateKey()
}
