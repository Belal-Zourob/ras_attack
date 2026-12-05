package be.kuleuven.rsbd.vault.engine.query;

public record SearchToken(SearchTokenType type, String lexeme, int position) {
}
