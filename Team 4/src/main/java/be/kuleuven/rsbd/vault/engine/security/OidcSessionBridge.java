package be.kuleuven.rsbd.vault.engine.security;

import be.kuleuven.rsbd.vault.domain.model.UserAccount;
import be.kuleuven.rsbd.vault.domain.model.Vault;
import be.kuleuven.rsbd.vault.domain.repository.UserAccountRepository;
import be.kuleuven.rsbd.vault.domain.repository.VaultRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URL;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Service
public class OidcSessionBridge extends OidcUserService {

    private final UserAccountRepository userAccountRepository;
    private final VaultRepository vaultRepository;
    private final String expectedIssuerUri;

    public OidcSessionBridge(UserAccountRepository userAccountRepository,
                             VaultRepository vaultRepository,
                             @Value("${vault.oauth.issuer-uri:https://idp.rsbd.securitybydesign.top/realms/team04}") String expectedIssuerUri) {
        this.userAccountRepository = userAccountRepository;
        this.vaultRepository = vaultRepository;
        this.expectedIssuerUri = expectedIssuerUri;
    }

    @Override
    @Transactional
    public OidcUser loadUser(OidcUserRequest userRequest) throws OAuth2AuthenticationException {
        OidcUser oidcUser = super.loadUser(userRequest);
        return synchronizeOidcIdentity(oidcUser);
    }

    @Transactional
    public VaultPrincipal synchronizeOidcIdentity(OidcUser oidcUser) {
        OidcIdToken idToken = oidcUser.getIdToken();
        if (idToken != null) {
            URL issuer = idToken.getIssuer();
            if (issuer == null || !issuer.toString().equals(expectedIssuerUri)) {
                throw new OAuth2AuthenticationException(new OAuth2Error("invalid_issuer"), "Untrusted OIDC token issuer");
            }
            Instant expiresAt = idToken.getExpiresAt();
            if (expiresAt == null || expiresAt.isBefore(Instant.now())) {
                throw new OAuth2AuthenticationException(new OAuth2Error("expired_token"), "OIDC ID token has expired");
            }
        }

        String subject = oidcUser.getSubject();
        if (subject == null || subject.isBlank()) {
            throw new OAuth2AuthenticationException(new OAuth2Error("invalid_oidc_subject"), "Missing OIDC subject claim");
        }

        String preferredUsername = oidcUser.getPreferredUsername();
        if (preferredUsername == null || preferredUsername.isBlank()) {
            preferredUsername = "oidc_" + subject.replaceAll("[^a-zA-Z0-9_]", "").toLowerCase(Locale.ROOT);
        } else {
            preferredUsername = preferredUsername.replaceAll("[^a-zA-Z0-9_.-]", "").toLowerCase(Locale.ROOT);
        }

        String email = oidcUser.getEmail();
        if (email == null || email.isBlank()) {
            email = preferredUsername + "@idp.rsbd.securitybydesign.top";
        }

        final String finalUsername = preferredUsername;
        final String finalEmail = email;

        UserAccount account = userAccountRepository.findByOidcSubject(subject)
                .orElseGet(() -> provisionNewOidcAccount(subject, finalUsername, finalEmail));

        return new VaultPrincipal(account, oidcUser.getAttributes(), oidcUser.getIdToken(), oidcUser.getUserInfo());
    }

    private UserAccount provisionNewOidcAccount(String subject, String baseUsername, String email) {
        String candidateUsername = baseUsername;
        int suffix = 1;
        while (userAccountRepository.existsByUsernameIgnoreCase(candidateUsername)) {
            candidateUsername = baseUsername + "_" + suffix++;
        }

        String candidateEmail = email;
        while (userAccountRepository.existsByEmailIgnoreCase(candidateEmail)) {
            candidateEmail = candidateUsername + "+" + UUID.randomUUID().toString().substring(0, 6) + "@idp.rsbd.securitybydesign.top";
        }

        UserAccount newAccount = new UserAccount(candidateUsername, candidateEmail);
        newAccount.setOidcSubject(subject);
        UserAccount saved = userAccountRepository.save(newAccount);

        Vault vault = new Vault(
                UUID.randomUUID().toString(),
                saved,
                saved.getUsername() + "'s Personal Vault",
                "Provisioned via OIDC federation"
        );
        vaultRepository.save(vault);
        return saved;
    }
}