package be.kuleuven.rsbd.vault.engine.crypto;

import org.springframework.stereotype.Component;

import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Arrays;

@Component
public class DeterministicIvGenerator
{

    public static final int GCM_IV_LENGTH = 12;
    private static final int INDEX_LENGTH = 4;
    private final SecureRandom secureRandom = new SecureRandom();

    public byte[] nextFrameIv(byte[] containerSalt, String sectionName, int chunkIndex)
    {
        byte[] mixed = Arrays.copyOf(containerSalt, containerSalt.length);
        byte[] indexBytes = ByteBuffer.allocate(INDEX_LENGTH).putInt(chunkIndex).array();
        for (int i = 0; i < INDEX_LENGTH; i++)
        {
            int position = mixed.length - INDEX_LENGTH + i;
            mixed[position] = (byte) (mixed[position] ^ indexBytes[i]);
        }
        byte[] digest = sha256(mixed);
        return Arrays.copyOf(digest, GCM_IV_LENGTH);
    }

    public byte[] generateSalt(int length)
    {
        byte[] salt = new byte[length];
        secureRandom.nextBytes(salt);
        return salt;
    }

    private byte[] sha256(byte[] input)
    {
        try
        {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return digest.digest(input);
        }
        catch (NoSuchAlgorithmException e)
        {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}