import { getPostBySlug } from "@/lib/blog";
import { readBlogShareImage } from "@/lib/blog-share-image";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, { params }: Props) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post?.thumbnail) {
    return new Response("Not found", { status: 404 });
  }

  const image = readBlogShareImage(post.thumbnail, { preferSameExtensionOg: true });
  if (!image) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(image.body, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
