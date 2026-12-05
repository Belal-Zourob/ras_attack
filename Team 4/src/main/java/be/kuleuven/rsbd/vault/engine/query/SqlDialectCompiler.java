package be.kuleuven.rsbd.vault.engine.query;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Component
public class SqlDialectCompiler {

    private final FilterAstParser astParser;
    private final SimilarityExpressionNormalizer sortNormalizer;
    private final JdbcTemplate jdbcTemplate;

    public SqlDialectCompiler(FilterAstParser astParser,
                              SimilarityExpressionNormalizer sortNormalizer,
                              JdbcTemplate jdbcTemplate) {
        this.astParser = astParser;
        this.sortNormalizer = sortNormalizer;
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Long> executeNoteIdSearch(Long authenticatedOwnerId, String rawQuery, String sortParam) {
        SearchFilterAst ast = astParser.parse(rawQuery, sortParam);
        StringBuilder sql = new StringBuilder("SELECT n.id FROM notes n WHERE n.owner_id = ?");
        List<Object> params = new ArrayList<>();
        params.add(authenticatedOwnerId);

        for (SearchFilterAst.FieldPredicate predicate : ast.predicates()) {
            switch (predicate.fieldName()) {
                case "tag", "tags" -> {
                    sql.append(" AND LOWER(n.tags) LIKE ?");
                    params.add("%" + predicate.expectedValue().toLowerCase(Locale.ROOT) + "%");
                }
                case "classification", "class", "level" -> {
                    sql.append(" AND UPPER(n.classification) = ?");
                    params.add(predicate.expectedValue().toUpperCase(Locale.ROOT));
                }
                case "title" -> {
                    sql.append(" AND LOWER(n.title) LIKE ?");
                    params.add("%" + predicate.expectedValue().toLowerCase(Locale.ROOT) + "%");
                }
                default -> {
                }
            }
        }

        if (ast.freeTextTerm() != null && !ast.freeTextTerm().isBlank()) {
            String pattern = "%" + ast.freeTextTerm().toLowerCase(Locale.ROOT) + "%";
            sql.append(" AND (LOWER(n.title) LIKE ? OR LOWER(n.raw_content) LIKE ? OR LOWER(n.tags) LIKE ?)");
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
        }

        SimilarityExpressionNormalizer.NormalizedSortFragment sortFragment =
                sortNormalizer.normalizeSortClause(ast.sortDirective());
        sql.append(" ORDER BY ").append(sortFragment.orderBySql());
        params.addAll(sortFragment.boundOrderParameters());

        return jdbcTemplate.query(
                sql.toString(),
                (rs, rowNum) -> rs.getLong("id"),
                params.toArray()
        );
    }
}
