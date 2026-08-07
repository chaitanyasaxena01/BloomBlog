import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Container from '../components/container/Container';
import apiService from '../lib/api';
import { useAppSelector } from '../store/store';
import type { PostDTO } from '../types';

function Dashboard() {
  const userData = useAppSelector((state) => state.auth.userData);
  const [posts, setPosts] = useState<PostDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userData?.id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    apiService
      .getPosts({ status: 'all', authorId: userData.id })
      .then((data) => {
        if (!cancelled) setPosts(data);
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userData?.id]);

  const activeCount = posts.filter((p) => p.status === 'active').length;
  const inactiveCount = posts.length - activeCount;

  return (
    <div className="py-8">
      <Container>
        <div className="bg-white shadow-md rounded-lg p-8 max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-center mb-6">User Dashboard</h1>

          <div className="mb-6 p-4 bg-gray-50 rounded-md">
            <h2 className="text-xl font-semibold mb-2">
              Welcome, {userData?.name || 'User'}!
            </h2>
            <p className="text-gray-600">
              Email: {userData?.email || 'Not available'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="bg-secondary-50 p-4 rounded-md text-center">
              <p className="text-2xl font-bold text-secondary-800">
                {loading ? '…' : posts.length}
              </p>
              <p className="text-sm text-secondary-600">Total posts</p>
            </div>
            <div className="bg-green-50 p-4 rounded-md text-center">
              <p className="text-2xl font-bold text-green-700">
                {loading ? '…' : activeCount}
              </p>
              <p className="text-sm text-secondary-600">Published</p>
            </div>
            <div className="bg-amber-50 p-4 rounded-md text-center">
              <p className="text-2xl font-bold text-amber-700">
                {loading ? '…' : inactiveCount}
              </p>
              <p className="text-sm text-secondary-600">Inactive</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-blue-50 p-6 rounded-md shadow-sm">
              <h3 className="text-lg font-semibold mb-3">Your Posts</h3>
              <p className="text-gray-600 mb-4">Browse all published articles</p>
              <Link
                to="/all-posts"
                className="inline-block bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 transition-colors"
              >
                View All Posts
              </Link>
            </div>

            <div className="bg-green-50 p-6 rounded-md shadow-sm">
              <h3 className="text-lg font-semibold mb-3">Create New Post</h3>
              <p className="text-gray-600 mb-4">
                Share your thoughts with the world
              </p>
              <Link
                to="/add-post"
                className="inline-block bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 transition-colors"
              >
                Create Post
              </Link>
            </div>
          </div>

          {!loading && posts.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold mb-3">Your recent posts</h3>
              <ul className="divide-y divide-secondary-100 border rounded-lg">
                {posts.slice(0, 5).map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between px-4 py-3 hover:bg-secondary-50"
                  >
                    <div>
                      <Link
                        to={`/post/${p.slug}`}
                        className="font-medium text-secondary-800 hover:text-primary-600"
                      >
                        {p.title}
                      </Link>
                      <span className="ml-2 text-xs uppercase tracking-wide text-secondary-500">
                        {p.status}
                      </span>
                    </div>
                    <Link
                      to={`/edit-post/${p.slug}`}
                      className="text-sm text-primary-600 hover:underline"
                    >
                      Edit
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}

export default Dashboard;
