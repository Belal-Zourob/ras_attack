package be.kuleuven.rsbd.vault.engine.crypto;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Arrays;

@Component
public class HkdfKeyRatchet
{

    private static final String PBKDF2_ALGO = "PBKDF2WithHmacSHA256";
    private static final String HMAC_SHA256 = "HmacSHA256";
    private static final String CONTAINER_CONTEXT = "CVBK_CONTAINER_KEY_V1";
    private static final int KEY_BITS = 256;
    private static final int SECTION_START_INDEX = 0;

    private final int pbkdf2Iterations;

    public HkdfKeyRatchet(@Value("${vault.crypto.pbkdf2-iterations:600000}") int pbkdf2Iterations)
    {
        this.pbkdf2Iterations = pbkdf2Iterations;
    }

    public byte[] deriveMasterKey(String backupPassphrase, byte[] salt)
    {
        if (backupPassphrase == null || backupPassphrase.length() < 8)
        {
            throw new IllegalArgumentException("Backup passphrase must be at least 8 characters");
        }
        char[] chars = backupPassphrase.toCharArray();
        PBEKeySpec spec = new PBEKeySpec(chars, salt, pbkdf2Iterations, KEY_BITS);
        try
        {
            SecretKeyFactory skf = SecretKeyFactory.getInstance(PBKDF2_ALGO);
            return skf.generateSecret(spec).getEncoded();
        }
        catch (GeneralSecurityException e)
        {
            throw new IllegalStateException("Key derivation failed", e);
        }
        finally
        {
            spec.clearPassword();
            Arrays.fill(chars, '\0');
        }
    }

    public SecretKeySpec deriveContainerKey(byte[] masterKey, byte[] salt)
    {
        try
        {
            Mac mac = Mac.getInstance(HMAC_SHA256);
            mac.init(new SecretKeySpec(salt, HMAC_SHA256));
            byte[] prk = mac.doFinal(masterKey);

            Mac expandMac = Mac.getInstance(HMAC_SHA256);
            expandMac.init(new SecretKeySpec(prk, HMAC_SHA256));
            expandMac.update(CONTAINER_CONTEXT.getBytes(StandardCharsets.UTF_8));
            expandMac.update((byte) 0x01);
            byte[] okm = expandMac.doFinal();
            return new SecretKeySpec(okm, "AES");
        }
        catch (GeneralSecurityException e)
        {
            throw new IllegalStateException("HKDF key expansion failed", e);
        }
    }

    public int beginSection(String sectionName)
    {
        return SECTION_START_INDEX;
    }
}