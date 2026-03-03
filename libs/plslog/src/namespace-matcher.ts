interface CachedPattern {
  pattern: string;
  regex?: RegExp;
  basePattern?: string;
  prefix?: string;
}

class NamespaceMatcher {
  private cachedPositivePatterns: CachedPattern[] = [];
  private cachedNegativePatterns: CachedPattern[] = [];
  private cachedConfig: string | undefined = undefined;

  matches(namespace?: string, namespaces?: string): boolean {
    const ns = this.normalize(namespace);

    // Cache parsed patterns if config hasn't changed
    if (this.cachedConfig !== namespaces) {
      this.parseAndCachePatterns(namespaces);
      this.cachedConfig = namespaces;
    }

    // If no namespaces are configured, allow all namespaces to log
    if (!this.cachedPositivePatterns.length) return true;

    // Check if namespace matches any positive pattern
    const matches = this.cachedPositivePatterns.some((entry) => {
      if (entry.pattern === '*') return true;

      if (entry.regex) {
        // Also match base namespace if pattern is like 'base:*'
        if (entry.regex.test(ns)) return true;
        // Check if base namespace matches (e.g., 'app' matches 'app:*')
        if (entry.basePattern && ns === entry.basePattern) {
          return true;
        }
        return false;
      }
      return ns === entry.pattern;
    });

    if (!matches) return false;

    // Check if namespace is excluded by any negative pattern
    for (const entry of this.cachedNegativePatterns) {
      if (entry.regex) {
        // For wildcard negations, check if namespace matches the pattern
        if (entry.regex.test(ns)) {
          return false;
        }
        // Also check prefix match (e.g., 'app:db' and 'app:db:query' match '-app:db:*')
        if (entry.prefix) {
          // Match if namespace equals the prefix or starts with prefix followed by ':'
          if (ns === entry.prefix || ns.startsWith(entry.prefix + ':')) {
            return false;
          }
        }
      }
      else {
        // For exact/prefix negations, check if namespace starts with the pattern
        if (ns.startsWith(entry.pattern)) {
          return false;
        }
      }
    }

    return true;
  }

  private normalize(value?: string | null): string {
    if (!value) return '';
    return value.replace(/:+$/, '');
  }

  private parseAndCachePatterns(namespaces?: string): void {
    this.cachedPositivePatterns = [];
    this.cachedNegativePatterns = [];

    if (!namespaces) return;

    const patterns = namespaces.split(',').map((s: string) => this.normalize(s.trim()));

    for (const pattern of patterns) {
      if (pattern.startsWith('-')) {
        // Negative pattern
        const negPattern = pattern.slice(1);
        const normalized = this.normalize(negPattern);

        if (normalized.includes('*')) {
          const escaped = normalized.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
          const regex = new RegExp('^' + escaped + '$');
          const prefix = this.normalize(normalized.replace(/\*.*$/, ''));
          this.cachedNegativePatterns.push({
            pattern: normalized,
            regex,
            prefix: prefix || undefined,
          });
        } else {
          this.cachedNegativePatterns.push({
            pattern: normalized,
          });
        }
      } else {
        // Positive pattern
        const normalized = this.normalize(pattern);

        if (normalized.includes('*')) {
          const escaped = normalized.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
          const regex = new RegExp('^' + escaped + '$');
          const basePattern = normalized.split(':')[0];
          this.cachedPositivePatterns.push({
            pattern: normalized,
            regex,
            basePattern: normalized.startsWith(basePattern + ':') ? basePattern : undefined,
          });
        } else {
          this.cachedPositivePatterns.push({
            pattern: normalized,
          });
        }
      }
    }
  }
}

const namespaceMatcher = new NamespaceMatcher();

export default namespaceMatcher;
