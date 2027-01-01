/* Adapted for INCEPTRON from Resume Matcher. See ORIGIN.md for changes. */
export function SafeHtml({html, className, as: Tag = "span"}) { return html ? <Tag className={className} style={{whiteSpace:"pre-line"}}>{html}</Tag> : null; }
