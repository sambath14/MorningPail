export interface BookListResponse {
count: number;
next: string | null; // URL of next page, null on last page
previous: string | null;
results: Book[];
}
export interface Book {
id: number;
title: string;
authors: Person[];
translators: Person[];
subjects: string[];
bookshelves: string[];
languages: string[];
summaries: string[];
formats: Record<string, string>; // MIME type -> URL
download_count: number;
copyright: boolean | null;
media_type: string;
}
// Used for both authors and translators
export interface Person {
name: string;
birth_year: number | null;
death_year: number | null;
}

export type filterOptions = 'Title A–Z'| 'Title Z–A'|'Author A–Z'|'Author Z–A'|'Download Count High to Low'|'Download Count Low to High'