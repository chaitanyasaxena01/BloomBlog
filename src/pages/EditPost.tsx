import { useEffect, useState } from 'react';
import { Container, PostForm } from '../components';
import apiService from '../lib/api';
import { useNavigate, useParams } from 'react-router-dom';
import { getErrorMessage, type PostDTO } from '../types';

function EditPost() {
  const [post, setPost] = useState<PostDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!slug) {
      navigate('/');
      return;
    }
    let cancelled = false;
    apiService
      .getPost(slug)
      .then((data) => {
        if (!cancelled) setPost(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Post not found'));
          window.setTimeout(() => navigate('/dashboard'), 1500);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, navigate]);

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-secondary-200 dark:border-secondary-700 border-t-primary-600 mx-auto" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-20 text-center text-secondary-600 dark:text-secondary-400">
        {error || 'Post not found'}
      </div>
    );
  }

  return (
    <div className="py-6 sm:py-8">
      <Container>
        <PostForm post={post} />
      </Container>
    </div>
  );
}

export default EditPost;
