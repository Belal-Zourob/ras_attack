package be.kuleuven.rsbd.vault.engine.query;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Component
public class FilterAstParser {

    private final SearchQueryLexer lexer;

    public FilterAstParser(SearchQueryLexer lexer) {
        this.lexer = lexer;
    }

    public SearchFilterAst parse(String rawQuery, String explicitSortParam) {
        List<SearchToken> tokens = lexer.tokenize(rawQuery);
        List<SearchFilterAst.FieldPredicate> predicates = new ArrayList<>();
        StringBuilder freeText = new StringBuilder();
        SearchFilterAst.SortDirective sortDirective = new SearchFilterAst.SortDirective(
                SearchFilterAst.SortField.UPDATED_AT, null, false
        );

        int idx = 0;
        while (idx < tokens.size()) {
            SearchToken current = tokens.get(idx);
            if (current.type() == SearchTokenType.EOF) {
                break;
            }
            if (current.type() == SearchTokenType.AND) {
                idx++;
                continue;
            }
            if (current.type() == SearchTokenType.SORT) {
                idx++;
                if (idx < tokens.size() && tokens.get(idx).type() == SearchTokenType.BY) {
                    idx++;
                }
                if (idx < tokens.size() && tokens.get(idx).type() == SearchTokenType.IDENTIFIER) {
                    String sortIdentifier = tokens.get(idx).lexeme();
                    idx++;
                    String anchor = null;
                    if (idx < tokens.size() && tokens.get(idx).type() == SearchTokenType.LPAREN) {
                        idx++;
                        if (idx < tokens.size() && (tokens.get(idx).type() == SearchTokenType.STRING_LITERAL
                                || tokens.get(idx).type() == SearchTokenType.IDENTIFIER)) {
                            anchor = tokens.get(idx).lexeme();
                            idx++;
                        }
                        if (idx < tokens.size() && tokens.get(idx).type() == SearchTokenType.RPAREN) {
                            idx++;
                        }
                    }
                    sortDirective = buildSortDirective(sortIdentifier, anchor);
                }
                continue;
            }
            if (current.type() == SearchTokenType.IDENTIFIER
                    && idx + 2 < tokens.size()
                    && tokens.get(idx + 1).type() == SearchTokenType.COLON) {
                String field = current.lexeme().toLowerCase(Locale.ROOT);
                SearchToken valToken = tokens.get(idx + 2);
                if (valToken.type() == SearchTokenType.IDENTIFIER || valToken.type() == SearchTokenType.STRING_LITERAL) {
                    predicates.add(new SearchFilterAst.FieldPredicate(field, valToken.lexeme()));
                    idx += 3;
                    continue;
                }
            }
            if (current.type() == SearchTokenType.IDENTIFIER || current.type() == SearchTokenType.STRING_LITERAL) {
                if (!freeText.isEmpty()) {
                    freeText.append(' ');
                }
                freeText.append(current.lexeme());
            }
            idx++;
        }

        if (explicitSortParam != null && !explicitSortParam.isBlank()) {
            sortDirective = buildSortDirective(explicitSortParam, sortDirective.similarityAnchor());
        }

        return new SearchFilterAst(predicates, freeText.toString().trim(), sortDirective);
    }

    private SearchFilterAst.SortDirective buildSortDirective(String rawSortName, String anchor) {
        if (rawSortName == null || rawSortName.isBlank()) {
            return new SearchFilterAst.SortDirective(SearchFilterAst.SortField.UPDATED_AT, null, false);
        }
        String normalized = rawSortName.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "created", "created_at", "createdat" ->
                    new SearchFilterAst.SortDirective(SearchFilterAst.SortField.CREATED_AT, null, false);
            case "title", "alpha" ->
                    new SearchFilterAst.SortDirective(SearchFilterAst.SortField.TITLE, null, true);
            case "similarity", "relevance", "score" ->
                    new SearchFilterAst.SortDirective(SearchFilterAst.SortField.RELEVANCE, anchor, false);
            default ->
                    new SearchFilterAst.SortDirective(SearchFilterAst.SortField.UPDATED_AT, null, false);
        };
    }
}
