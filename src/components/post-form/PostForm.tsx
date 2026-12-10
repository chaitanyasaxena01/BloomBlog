import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Input, RTE, Select } from '..';
import apiService from '../../lib/api';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../store/store';
import { getErrorMessage, type PostDTO } from '../../types';
import { normalizePostStatus } from '../../shared/blog';

export interface PostFormValues {
  title: string;
  slug: string;
  content: string;
  status: string;
  image?: FileList;
}

export interface PostFormProps {
  post?: PostDTO;
}

export default function PostForm({ post }: PostFormProps) {
  const { register, handleSubmit, watch, setValue, control, getValues } =
    useForm<PostFormValues>({
      defaultValues: {
        title: post?.title || '',
        slug: post?.slug || '',
        content: post?.content || '',
        status: post?.status || 'active',
      },
    });

  const navigate = useNavigate();
  const userData = useAppSelector((state) => state.auth.userData);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (data: PostFormValues) => {
    setError('');
    setSubmitting(true);
    try {
      if (!userData?.id) {
        setError('You must be signed in to publish a post.');
        return;
      }

      let featuredImage: string | null = post?.featuredImage ?? null;
      const imageFile = data.image?.item(0);

      if (imageFile) {
        const file = await apiService.uploadFile(imageFile);
        featuredImage = file.id;
      } else if (!post) {
        setError('Featured image is required');
        return;
      }

      const payload = {
        title: data.title,
        slug: data.slug,
        content: data.content,
        status: normalizePostStatus(data.status),
        featuredImage,
      };

      if (post) {
        const dbPost = await apiService.updatePost(post.slug, payload);
        navigate(`/post/${dbPost.slug}`);
      } else {
        const dbPost = await apiService.createPost(payload);
        navigate(`/post/${dbPost.slug}`);
      }
    } catch (err: unknown) {
      console.error('Error submitting post:', err);
      setError(getErrorMessage(err, 'Failed to save post. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const slugTransform = useCallback((value: string) => {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-zA-Z\d\s-]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }, []);

  useEffect(() => {
    const subscription = watch((value, { name }) => {
      if (name === 'title' && !post && typeof value.title === 'string') {
        setValue('slug', slugTransform(value.title), { shouldValidate: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, slugTransform, setValue, post]);

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(submit)(e);
      }}
      className="flex flex-wrap"
    >
      {error && (
        <div className="w-full mb-4 p-3 bg-red-100 text-red-700 rounded-lg border border-red-200">
          {error}
        </div>
      )}
      <div className="w-full lg:w-2/3 px-2">
        <Input
          label="Title :"
          placeholder="Title"
          className="mb-4"
          {...register('title', { required: true })}
        />
        <Input
          label="Slug :"
          placeholder="Slug"
          className="mb-4"
          {...register('slug', { required: true })}
          onInput={(e) => {
            setValue('slug', slugTransform(e.currentTarget.value), {
              shouldValidate: true,
            });
          }}
        />
        <RTE<PostFormValues>
          label="Content :"
          name="content"
          control={control}
          defaultValue={getValues('content')}
        />
      </div>
      <div className="w-full lg:w-1/3 px-2 mt-4 lg:mt-0">
        <Input
          label="Featured Image :"
          type="file"
          className="mb-4"
          accept="image/png, image/jpg, image/jpeg, image/gif, image/webp"
          {...register('image', { required: !post })}
        />
        {post?.featuredImage && (
          <div className="w-full mb-4">
            <img
              src={apiService.getFilePreview(
                post.featuredImageUrl || post.featuredImage
              )}
              alt={post.title}
              className="rounded-lg w-full object-cover max-h-48"
            />
          </div>
        )}
        <Select
          options={['active', 'inactive']}
          label="Status"
          className="mb-4"
          {...register('status', { required: true })}
        />
        <Button
          type="submit"
          bgColor={post ? 'bg-green-500' : undefined}
          className="w-full disabled:opacity-60"
          disabled={submitting}
        >
          {submitting ? 'Saving…' : post ? 'Update' : 'Submit'}
        </Button>
      </div>
    </form>
  );
}
