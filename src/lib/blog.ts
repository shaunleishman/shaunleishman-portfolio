import fs from "fs";
import path from "path";
import matter from "gray-matter";
import readingTime from "reading-time";
import { type BlogCategoryId, resolveBlogCategoryId } from "@/lib/blog-categories";

const BLOG_DIR = path.join(process.cwd(), "src/content/blog");

export type BlogCollaborator = {
  name: string;
  role: string;
  /** Portrait under /public, e.g. /images/blog/arron-leishman.png */
  image: string;
  linkedInUrl?: string;
};

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  date: string;
  published: boolean;
  category: BlogCategoryId;
  tags: string[];
  /** Optional share/card image under /public, e.g. /images/blog/my-post.jpg (1200×630 recommended). */
  thumbnail?: string;
  /** Optional narrated-audio file under /public, e.g. /audio/my-post.mp3. Renders the article audio player when set. */
  audioUrl?: string;
  /** Optional collaborator credit shown on the article. */
  collaboration?: BlogCollaborator;
  content: string;
  readingTime: string;
};

/** Index card fields. Article markdown stays on the server. */
export type BlogPostSummary = Omit<BlogPost, "content">;

type PostCacheEntry = {
  mtimeMs: number;
  size: number;
  post: BlogPost;
};

const postCache = new Map<string, PostCacheEntry>();

export function getAllPosts(): BlogPost[] {
  if (!fs.existsSync(BLOG_DIR)) return [];

  return fs
    .readdirSync(BLOG_DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => getPostBySlug(file.replace(/\.md$/, "")))
    .filter((post): post is BlogPost => post !== null && post.published)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** Published cards for the blog index. Does not include article markdown. */
export function getPublishedPostSummaries(): BlogPostSummary[] {
  return getAllPosts().map((post) => ({
    slug: post.slug,
    title: post.title,
    description: post.description,
    date: post.date,
    published: post.published,
    category: post.category,
    tags: post.tags,
    thumbnail: post.thumbnail,
    audioUrl: post.audioUrl,
    collaboration: post.collaboration,
    readingTime: post.readingTime,
  }));
}

export function getPostBySlug(slug: string): BlogPost | null {
  if (!isSafeBlogSlug(slug)) return null;

  const filePath = path.resolve(BLOG_DIR, `${slug}.md`);
  const root = path.resolve(BLOG_DIR);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) return null;

  let fileStats: fs.Stats;
  try {
    fileStats = fs.statSync(filePath);
  } catch {
    postCache.delete(slug);
    return null;
  }

  // Reuse the parsed post until the file mtime or size changes.
  // Reading time still runs on the body, including <!-- viz:… --> comments.
  const cached = postCache.get(slug);
  if (cached && cached.mtimeMs === fileStats.mtimeMs && cached.size === fileStats.size) {
    return cached.post;
  }

  const raw = fs.readFileSync(filePath, "utf-8");
  const { data, content } = matter(raw);
  const stats = readingTime(content);
  const collaboration = parseCollaboration(data.collaboration);

  const post: BlogPost = {
    slug,
    title: data.title,
    description: data.description,
    date: blogDateString(data.date),
    published: data.published ?? true,
    category: resolveBlogCategoryId(data.category, data.tags ?? []),
    tags: data.tags ?? [],
    thumbnail: data.thumbnail,
    audioUrl: data.audioUrl,
    collaboration,
    content,
    readingTime: stats.text,
  };

  postCache.set(slug, { mtimeMs: fileStats.mtimeMs, size: fileStats.size, post });
  return post;
}

function isSafeBlogSlug(slug: string): boolean {
  return slug.length > 0 && !slug.includes("/") && !slug.includes("\\") && !slug.includes("..");
}

function blogDateString(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getUTCFullYear();
    const month = String(value.getUTCMonth() + 1).padStart(2, "0");
    const day = String(value.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return String(value ?? "");
}

function parseCollaboration(value: unknown): BlogCollaborator | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.name !== "string" ||
    typeof raw.role !== "string" ||
    typeof raw.image !== "string"
  ) {
    return undefined;
  }

  return {
    name: raw.name,
    role: raw.role,
    image: raw.image,
    linkedInUrl: typeof raw.linkedInUrl === "string" ? raw.linkedInUrl : undefined,
  };
}
