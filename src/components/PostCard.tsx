import storageService from '../lib/storage';
import { Link } from 'react-router-dom';

export interface PostCardProps {
  id: string;
  slug?: string;
  title: string;
  featuredImage?: string | null;
  featuredImageUrl?: string | null;
}

function PostCard({
  id,
  slug,
  title,
  featuredImage,
  featuredImageUrl,
}: PostCardProps) {
  const href = slug || id;
  const imageSrc =
    featuredImageUrl || storageService.getFilePreview(featuredImage);

  return (
    <Link to={`/post/${href}`}>
      <div className="w-full bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all duration-300 hover:translate-y-[-5px] h-full">
        <div className="w-full justify-center mb-4 overflow-hidden rounded-xl bg-secondary-100">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={title}
              className="rounded-xl w-full h-48 object-cover hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="h-48 flex items-center justify-center text-secondary-400 text-sm">
              No image
            </div>
          )}
        </div>
        <h2 className="text-xl font-bold text-secondary-800 mt-2 line-clamp-2">
          {title}
        </h2>
      </div>
    </Link>
  );
}

export default PostCard;
