import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container, PostCard } from '../components';
import apiService from '../lib/api';
import { useAppSelector } from '../store/store';
import { getErrorMessage, type PostDTO } from '../types';

function Home() {
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const authStatus = useAppSelector((state) => state.auth.status);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiService
      .getPosts({ status: 'active' })
      .then((data) => {
        if (!cancelled) setPosts(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err, 'Failed to load posts'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="w-full py-16 text-center">
        <Container>
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-500 mx-auto" />
          <p className="mt-4 text-secondary-600">Loading posts…</p>
        </Container>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full py-16 text-center">
        <Container>
          <h1 className="text-2xl font-bold text-secondary-800 mb-2">
            Could not load posts
          </h1>
          <p className="text-secondary-600 mb-4">{error}</p>
          <p className="text-sm text-secondary-500">
            Make sure the API is running on port 9000 and{' '}
            <code className="bg-secondary-100 px-1 rounded">DATABASE_URL</code>{' '}
            is configured.
          </p>
        </Container>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="w-full py-16 mt-4 text-center">
        <Container>
          <h1 className="text-3xl font-bold text-secondary-800 font-display mb-4">
            Welcome to BloomBlog
          </h1>
          <p className="text-xl text-secondary-600 max-w-2xl mx-auto mb-6">
            {authStatus
              ? 'No published posts yet. Create your first article and share it with the world.'
              : 'Sign in to read posts or create your own blog posts to share with the world.'}
          </p>
          {authStatus ? (
            <Link
              to="/add-post"
              className="inline-block bg-primary-600 text-white px-6 py-2 rounded-lg hover:bg-primary-700 transition-colors"
            >
              Create a post
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-block bg-primary-600 text-white px-6 py-2 rounded-lg hover:bg-primary-700 transition-colors"
            >
              Sign in
            </Link>
          )}
        </Container>
      </div>
    );
  }

  return (
    <div className="w-full py-8">
      <Container>
        <h1 className="text-3xl font-bold text-secondary-800 font-display mb-8 text-center">
          Latest Blog Posts
        </h1>
        <div className="flex flex-wrap">
          {posts.map((post) => (
            <div
              key={post.id}
              className="p-2 w-full sm:w-1/2 md:w-1/3 lg:w-1/4"
            >
              <PostCard {...post} />
            </div>
          ))}
        </div>
      </Container>
    </div>
  );
}

export default Home;
