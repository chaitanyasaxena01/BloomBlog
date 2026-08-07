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

  return (
    <div className="py-8">
      <Container>
        <h1 className="text-2xl font-bold text-secondary-800 mb-6 px-2">
          Edit post
        </h1>
        <PostForm post={post} />
      </Container>
    </div>
  );
}

export default EditPost;
