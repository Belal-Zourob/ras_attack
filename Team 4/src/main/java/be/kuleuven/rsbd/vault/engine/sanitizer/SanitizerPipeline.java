package be.kuleuven.rsbd.vault.engine.sanitizer;

import org.springframework.stereotype.Component;

@Component
public class SanitizerPipeline {

    private final AstTreeBuilder treeBuilder;
    private final MathMacroExpander macroExpander;
    private final SecurityPolicyVisitor policyVisitor;
    private final CanonicalHtmlSerializer htmlSerializer;

    public SanitizerPipeline(AstTreeBuilder treeBuilder,
                             MathMacroExpander macroExpander,
                             SecurityPolicyVisitor policyVisitor,
                             CanonicalHtmlSerializer htmlSerializer) {
        this.treeBuilder = treeBuilder;
        this.macroExpander = macroExpander;
        this.policyVisitor = policyVisitor;
        this.htmlSerializer = htmlSerializer;
    }

    public String sanitize(String rawContent) {
        AstNode ast = treeBuilder.parseToAst(rawContent);
        policyVisitor.enforcePolicy(ast);
        macroExpander.expandMacros(ast);
        return htmlSerializer.serialize(ast);
    }
}