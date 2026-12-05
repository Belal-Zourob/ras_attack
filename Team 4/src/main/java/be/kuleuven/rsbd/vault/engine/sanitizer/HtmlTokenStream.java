package be.kuleuven.rsbd.vault.engine.sanitizer;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class HtmlTokenStream {

    private static final Pattern ATTR_PATTERN = Pattern.compile(
            "([a-zA-Z0-9_-]+)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))"
    );

    public record HtmlToken(boolean isTag, boolean isClosing, String tagName, Map<String, String> attributes, String rawText) {
    }

    public List<HtmlToken> tokenize(String input) {
        List<HtmlToken> tokens = new ArrayList<>();
        if (input == null || input.isEmpty()) {
            return tokens;
        }

        int i = 0;
        int n = input.length();
        while (i < n) {
            int lt = input.indexOf('<', i);
            if (lt < 0) {
                tokens.add(new HtmlToken(false, false, null, Map.of(), input.substring(i)));
                break;
            }
            if (lt > i) {
                tokens.add(new HtmlToken(false, false, null, Map.of(), input.substring(i, lt)));
            }
            int gt = input.indexOf('>', lt + 1);
            if (gt < 0) {
                tokens.add(new HtmlToken(false, false, null, Map.of(), input.substring(lt)));
                break;
            }
            String inside = input.substring(lt + 1, gt).trim();
            if (inside.isEmpty()) {
                tokens.add(new HtmlToken(false, false, null, Map.of(), "<>"));
                i = gt + 1;
                continue;
            }
            boolean closing = inside.startsWith("/");
            if (closing) {
                inside = inside.substring(1).trim();
            }
            if (inside.endsWith("/")) {
                inside = inside.substring(0, inside.length() - 1).trim();
            }
            String[] parts = inside.split("\\s+", 2);
            String tag = parts[0].toLowerCase(Locale.ROOT);
            if (!tag.matches("[a-z0-9]+")) {
                tokens.add(new HtmlToken(false, false, null, Map.of(), input.substring(lt, gt + 1)));
                i = gt + 1;
                continue;
            }

            Map<String, String> attrs = new LinkedHashMap<>();
            if (!closing && parts.length > 1) {
                Matcher matcher = ATTR_PATTERN.matcher(parts[1]);
                while (matcher.find()) {
                    String attrName = matcher.group(1).toLowerCase(Locale.ROOT);
                    String val = matcher.group(2) != null ? matcher.group(2)
                            : (matcher.group(3) != null ? matcher.group(3) : matcher.group(4));
                    attrs.put(attrName, val != null ? val : "");
                }
            }
            tokens.add(new HtmlToken(true, closing, tag, attrs, null));
            i = gt + 1;
        }
        return tokens;
    }
}
