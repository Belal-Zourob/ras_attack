package be.kuleuven.rsbd.vault.engine.query;

public enum SearchTokenType {
    IDENTIFIER,
    COLON,
    STRING_LITERAL,
    AND,
    SORT,
    BY,
    LPAREN,
    RPAREN,
    EOF
}
