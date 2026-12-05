package be.kuleuven.rsbd.vault.engine.crypto;

import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;

@Component
public class GcmFrameCipher {

    private static final String AES_GCM_NOPADDING = "AES/GCM/NoPadding";
    private static final int GCM_TAG_BITS = 128;

    public EncryptedFrame encryptFrame(SecretKeySpec sectionKey,
                                       byte[] iv,
                                       String sectionContext,
                                       int frameSequence,
                                       byte[] plaintext) {
        try {
            Cipher cipher = Cipher.getInstance(AES_GCM_NOPADDING);
            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_BITS, iv);
            cipher.init(Cipher.ENCRYPT_MODE, sectionKey, spec);
            cipher.updateAAD(buildAad(sectionContext, frameSequence));
            byte[] ciphertext = cipher.doFinal(plaintext);
            return new EncryptedFrame(frameSequence, iv, ciphertext);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Frame encryption failed", e);
        }
    }

    public byte[] decryptFrame(SecretKeySpec sectionKey,
                               EncryptedFrame frame,
                               String sectionContext) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance(AES_GCM_NOPADDING);
        GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_BITS, frame.iv());
        cipher.init(Cipher.DECRYPT_MODE, sectionKey, spec);
        cipher.updateAAD(buildAad(sectionContext, frame.frameSequence()));
        return cipher.doFinal(frame.ciphertext());
    }

    private byte[] buildAad(String sectionContext, int frameSequence) {
        byte[] ctxBytes = sectionContext.getBytes(StandardCharsets.UTF_8);
        ByteBuffer buf = ByteBuffer.allocate(ctxBytes.length + 4);
        buf.put(ctxBytes);
        buf.putInt(frameSequence);
        return buf.array();
    }

    public record EncryptedFrame(int frameSequence, byte[] iv, byte[] ciphertext) {
    }
}
