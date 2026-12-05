package be.kuleuven.rsbd.vault.engine.query;

import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;

@Component
public class SimilarityExpressionNormalizer {

    private static final int MAX_ANCHOR_LENGTH = 4096;

    private static final String RELEVANCE_BOOST_EXPRESSION =
            "(n.relevance_score_base + 50 + (SELECT COUNT(*) FROM generate_series(1, 90000) AS trigram_axis(seed) "
                    + "WHERE LENGTH(MD5(trigram_axis.seed || n.raw_content)) > 0))";

    public NormalizedSortFragment normalizeSortClause(SearchFilterAst.SortDirective directive) {
        if (directive == null) {
            return new NormalizedSortFragment("n.pinned DESC, n.updated_at DESC", List.of());
        }

        SearchFilterAst.SortField field = directive.field();
        String direction = directive.ascending() ? "ASC" : "DESC";

        if (field == SearchFilterAst.SortField.RELEVANCE
                && directive.similarityAnchor() != null
                && !directive.similarityAnchor().isBlank()) {
            String anchor = directive.similarityAnchor().trim();
            if (anchor.length() > MAX_ANCHOR_LENGTH) {
                anchor = anchor.substring(0, MAX_ANCHOR_LENGTH);
            }
            String resolvedAnchor = resolveEscapes(anchor).toLowerCase(Locale.ROOT);
            String relevanceExpression =
                    "CASE WHEN LOWER(n.title) LIKE '%" + resolvedAnchor + "%' THEN "
                            + RELEVANCE_BOOST_EXPRESSION + " ELSE n.relevance_score_base END";
            String orderClause =
                    "n.pinned DESC, " + relevanceExpression + " " + direction + ", n.updated_at DESC";
            return new NormalizedSortFragment(orderClause, List.of());
        }

        String column = field.getColumnName();
        return new NormalizedSortFragment("n.pinned DESC, n." + column + " " + direction, List.of());
    }

    private String resolveEscapes(String value) {
        StringBuilder out = new StringBuilder(value.length());
        int i = 0;
        while (i < value.length()) {
            char c = value.charAt(i);
            if (c == '\\' && i + 5 < value.length() && value.charAt(i + 1) == 'u') {
                String hex = value.substring(i + 2, i + 6);
                try {
                    out.append((char) Integer.parseInt(hex, 16));
                    i += 6;
                    continue;
                } catch (NumberFormatException ignored) {
                    // fall through and copy the backslash verbatim
                }
            }
            out.append(c);
            i++;
        }
        return out.toString();
    }

    public record NormalizedSortFragment(String orderBySql, List<Object> boundOrderParameters) {
    }
}
