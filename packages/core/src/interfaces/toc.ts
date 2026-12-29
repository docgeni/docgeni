/**
 * Inclusive heading level range for the table of contents, for example `[2, 4]`.
 * Levels are 1-based (h1-h6).
 */
export type DocgeniTocLevels = [number, number];

export interface HeadingLink {
    /* id of the section*/
    id: string;

    /* header type h1/h2/h3/h4/h5/h6 */
    type: string;

    /* name of the anchor */
    name: string;

    /** level of the section */
    level?: number;
}
