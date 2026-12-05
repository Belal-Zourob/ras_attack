package be.kuleuven.rsbd.vault.engine.query;

import java.util.List;

public record SearchFilterAst(
        List<FieldPredicate> predicates,
        String freeTextTerm,
        SortDirective sortDirective
) {
    public record FieldPredicate(String fieldName, String expectedValue) {
    }

    public record SortDirective(SortField field, String similarityAnchor, boolean ascending) {
    }

    public enum SortField {
        UPDATED_AT("updated_at"),
        CREATED_AT("created_at"),
        TITLE("title"),
        RELEVANCE("relevance_score_base");

        private final String columnName;

        SortField(String columnName) {
            this.columnName = columnName;
        }

        public String getColumnName() {
            return columnName;
        }
    }
}
