type CookieScope = { domain?: string; path: string };

const cookieDomains = (): (string | undefined)[] => {
  const labels = location.hostname.split(".");
  const domains: (string | undefined)[] = [undefined];
  for (let i = 0; i < labels.length - 1; i++) {
    const suffix = labels.slice(i).join(".");
    domains.push(suffix, `.${suffix}`);
  }
  return domains;
};

const cookiePaths = (): string[] => {
  const paths = new Set(["/"]);
  let prefix = "";
  for (const segment of location.pathname.split("/").filter(Boolean)) {
    prefix += `/${segment}`;
    paths.add(prefix);
    paths.add(`${prefix}/`);
  }
  return [...paths];
};

export const cookieScopes = (): CookieScope[] =>
  cookieDomains().flatMap((domain) => cookiePaths().map((path) => ({ domain, path })));

export const scopeAttributes = ({ domain, path }: CookieScope) =>
  `path=${path}${domain ? `; domain=${domain}` : ""}`;

export const expireCookieEverywhere = (name: string) => {
  for (const scope of cookieScopes()) {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; ${scopeAttributes(scope)}`;
  }
};
