
class NamespaceMatcher {
  private cachedPatterns: string[] | null = null;
  private cachedConfig: string | undefined = undefined;

  matches(namespace?: string, namespaces?: string): boolean {
    const ns = this.normalize(namespace);

    // Cache parsed patterns if config hasn't changed
    if (this.cachedConfig !== namespaces) {
      this.cachedPatterns = this.parsePatterns(namespaces);
      this.cachedConfig = namespaces;
    }

    const enabledNamespaces = this.cachedPatterns || [];

    // If no namespaces are configured, allow all namespaces to log
    if (!enabledNamespaces.length) return true;

    // Separate positive and negative patterns
    const positivePatterns: string[] = [];
    const negativePatterns: string[] = [];

    for (const pattern of enabledNamespaces) {
      if (pattern.startsWith('-')) {
        negativePatterns.push(pattern.slice(1));
      } else {
        positivePatterns.push(pattern);
      }
    }

    // Check if namespace matches any positive pattern
    const matches = positivePatterns.some((pattern) => {
      if (pattern === '*') return true;
      const normalizedPattern = this.normalize(pattern);
      if (pattern.includes('*')) {
        const regex = new RegExp('^' + normalizedPattern.replace(/\*/g, '.*') + '$');
        // Also match base namespace if pattern is like 'base:*'
        if (regex.test(ns)) return true;
        // Check if base namespace matches (e.g., 'app' matches 'app:*')
        const basePattern = normalizedPattern.split(':')[0];
        if (ns === basePattern && normalizedPattern.startsWith(basePattern + ':')) {
          return true;
        }
        return false;
      }
      return ns === normalizedPattern;
    });

    if (!matches) return false;

    // Check if namespace is excluded by any negative pattern
    for (const negPattern of negativePatterns) {
      const neg = this.normalize(negPattern);
      if (neg.includes('*')) {
        // For wildcard negations, check if namespace matches the pattern
        const regex = new RegExp('^' + neg.replace(/\*/g, '.*') + '$');
        if (regex.test(ns)) {
          return false;
        }
        // Also check prefix match (e.g., 'app:db' and 'app:db:query' match '-app:db:*')
        const negPrefix = this.normalize(neg.replace(/\*.*$/, ''));
        if (negPrefix) {
          // Match if namespace equals the prefix or starts with prefix followed by ':'
          if (ns === negPrefix || ns.startsWith(negPrefix + ':')) {
            return false;
          }
        }
      }
      else {
        // For exact/prefix negations, check if namespace starts with the pattern
        if (ns.startsWith(neg)) {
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

  private parsePatterns(namespaces?: string): string[] {
    if (!namespaces) return [];
    return namespaces.split(',').map((s: string) => this.normalize(s.trim()));
  }
}

const namespaceMatcher = new NamespaceMatcher();

export default namespaceMatcher;
