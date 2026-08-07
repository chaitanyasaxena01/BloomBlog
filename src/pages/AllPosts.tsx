import { useState, useEffect } from 'react';
import { Container, PostCard } from '../components';
import apiService from '../lib/api';
import { getErrorMessage, type PostDTO } from '../types';

function AllPosts() {
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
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

  return (
    <div className="w-full py-8 bg-secondary-50">
      <Container>
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-secondary-800 font-display text-center">
            All Articles
          </h1>
          <p className="text-center text-secondary-600 mt-2">
            Explore all our latest blog posts
          </p>
        </div>

        {loading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary-500 mx-auto" />
          </div>
        )}

        {error && <p className="text-center text-red-600 py-8">{error}</p>}

        {!loading && !error && posts.length === 0 && (
          <p className="text-center text-secondary-600 py-8">
            No articles yet. Be the first to publish!
          </p>
        )}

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

export default AllPosts;
