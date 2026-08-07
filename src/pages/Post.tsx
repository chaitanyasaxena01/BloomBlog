import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import apiService from '../lib/api';
import storageService from '../lib/storage';
import { Button, Container } from '../components';
import parse from 'html-react-parser';
import { useAppSelector } from '../store/store';
import { getErrorMessage, type PostDTO } from '../types';

function sanitizeHtml(html: string | null | undefined): string {
  if (!html || typeof html !== 'string') return '';
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

export default function Post() {
  const [post, setPost] = useState<PostDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const userData = useAppSelector((state) => state.auth.userData);

  const isAuthor = post && userData ? post.userId === userData.id : false;

  useEffect(() => {
    if (!slug) {
      navigate('/');
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiService
      .getPost(slug)
      .then((data) => {
        if (!cancelled) setPost(data);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Post not found');
          setTimeout(() => navigate('/'), 1500);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, navigate]);

  const deletePost = async () => {
    if (!post || !window.confirm('Delete this post permanently?')) return;
    setDeleting(true);
    try {
      await apiService.deletePost(post.slug);
      navigate('/');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to delete post'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-500 mx-auto" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-16 text-center text-secondary-600">
        {error || 'Post not found'}
      </div>
    );
  }

  const imageSrc =
    post.featuredImageUrl ||
    storageService.getFilePreview(post.featuredImage);

  return (
    <div className="py-8">
      <Container>
        {error && (
          <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg">
            {error}
          </div>
        )}
        <div className="w-full flex justify-center mb-6 relative border rounded-xl p-2 shadow-md overflow-hidden bg-white">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={post.title}
              className="rounded-xl w-full max-h-[500px] object-cover"
            />
          ) : (
            <div className="w-full h-48 flex items-center justify-center text-secondary-400">
              No featured image
            </div>
          )}

          {isAuthor && (
            <div className="absolute right-6 top-6 flex gap-2">
              <Link to={`/edit-post/${post.slug}`}>
                <Button
                  bgColor="bg-primary-500"
                  className="hover:bg-primary-600 transition-colors"
                >
                  Edit
                </Button>
              </Link>
              <Button
                bgColor="bg-red-500"
                className="hover:bg-red-600 transition-colors disabled:opacity-60"
                onClick={() => {
                  void deletePost();
                }}
                disabled={deleting}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </Button>
            </div>
          )}
        </div>
        <div className="w-full mb-4">
          <h1 className="text-3xl font-bold text-secondary-800 font-display">
            {post.title}
          </h1>
          {post.author?.name && (
            <p className="text-secondary-500 mt-2">
              By {post.author.name}
              {post.createdAt &&
                ` · ${new Date(post.createdAt).toLocaleDateString()}`}
            </p>
          )}
        </div>
        <div className="browser-css prose prose-lg max-w-none prose-headings:font-display prose-headings:text-secondary-800 prose-p:text-secondary-600">
          {parse(sanitizeHtml(post.content))}
        </div>
      </Container>
    </div>
  );
}
