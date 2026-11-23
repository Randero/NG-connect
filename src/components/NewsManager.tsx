import React, { useCallback, useEffect, useState } from 'react';
import { Newspaper, Plus, Pencil, Trash2, Eye, EyeOff, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { successToast, errorToast } from '@/components/ui/enhanced-toast';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

type NewsRow = Tables<'news'>;

const PAGE_SIZE = 50;
const BUCKET = 'gallery-images'; // existing public bucket; only admins can upload to it
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// Extensions come from the checked MIME type, never from the file name (and SVG is excluded
// because it can carry scripts).
const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// Mirror the database CHECK constraints so people get a clear message before submitting.
const TITLE_MIN = 5;
const TITLE_MAX = 200;
const CONTENT_MIN = 50;
const CONTENT_MAX = 50000;

const storagePathFromUrl = (url: string | null): string | null => {
  if (!url) return null;
  const marker = `/${BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  try {
    return decodeURIComponent(url.slice(index + marker.length).split('?')[0]);
  } catch {
    return null;
  }
};

interface NewsManagerProps {
  /** `profiles.id` of the signed-in admin (the news.author_id foreign key points at profiles.id). */
  authorProfileId?: string;
}

export const NewsManager: React.FC<NewsManagerProps> = ({ authorProfileId }) => {
  const [items, setItems] = useState<NewsRow[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<NewsRow | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [publish, setPublish] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  const fetchNews = useCallback(async (reset: boolean, currentCount = 0) => {
    try {
      const from = reset ? 0 : currentCount;
      const { data, error } = await supabase
        .from('news')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);

      if (error) throw error;

      const rows = data || [];
      setItems(prev => (reset ? rows : [...prev, ...rows]));
      setHasMore(rows.length === PAGE_SIZE);
    } catch (error) {
      console.error('Error fetching news:', error);
      errorToast('❌ Could Not Load News', 'Please refresh the page and try again.');
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews(true);
  }, [fetchNews]);

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setContent('');
    setPublish(true);
    setFile(null);
    setRemoveImage(false);
    setFileInputKey(key => key + 1);
  };

  const startEditing = (item: NewsRow) => {
    setEditing(item);
    setTitle(item.title);
    setContent(item.content);
    setPublish(!!item.is_published);
    setFile(null);
    setRemoveImage(false);
    setFileInputKey(key => key + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const removeStoredImage = async (url: string | null) => {
    const path = storagePathFromUrl(url);
    if (!path) return;
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error) console.error('Could not remove old image:', error);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    if (selected) {
      if (!IMAGE_EXTENSIONS[selected.type]) {
        errorToast('⚠️ Unsupported Image', 'Please choose a JPG, PNG, WebP or GIF image.');
        setFileInputKey(key => key + 1);
        return;
      }
      if (selected.size > MAX_IMAGE_BYTES) {
        errorToast('⚠️ Image Too Large', 'Please choose an image smaller than 5 MB.');
        setFileInputKey(key => key + 1);
        return;
      }
    }
    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanTitle = title.trim();
    const cleanContent = content.trim();

    if (cleanTitle.length < TITLE_MIN || cleanTitle.length > TITLE_MAX) {
      errorToast('⚠️ Invalid Title', `The title must be between ${TITLE_MIN} and ${TITLE_MAX} characters.`);
      return;
    }
    if (cleanContent.length < CONTENT_MIN || cleanContent.length > CONTENT_MAX) {
      errorToast(
        '⚠️ Invalid Content',
        `The article must be between ${CONTENT_MIN} and ${CONTENT_MAX.toLocaleString()} characters.`
      );
      return;
    }

    setSaving(true);
    let uploadedPath: string | null = null;

    try {
      let imageUrl = editing?.image_url ?? null;

      if (file) {
        uploadedPath = `news/${Date.now()}-${crypto.randomUUID()}.${IMAGE_EXTENSIONS[file.type]}`;
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(uploadedPath, file, { contentType: file.type });
        if (uploadError) throw uploadError;

        imageUrl = supabase.storage.from(BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
      } else if (removeImage) {
        imageUrl = null;
      }

      // Keep the original publish date when re-publishing; set it the first time only.
      const publishedAt = editing?.published_at ?? (publish ? new Date().toISOString() : null);

      const payload = {
        title: cleanTitle,
        content: cleanContent,
        image_url: imageUrl,
        is_published: publish,
        published_at: publishedAt,
      };

      const { error } = editing
        ? await supabase.from('news').update(payload).eq('id', editing.id)
        : await supabase.from('news').insert({ ...payload, author_id: authorProfileId ?? null });

      if (error) throw error;

      // The old image is no longer referenced once the row has been saved.
      if (editing?.image_url && (file || removeImage)) {
        await removeStoredImage(editing.image_url);
      }

      successToast(
        editing ? '✅ Article Updated' : '✅ Article Saved',
        publish ? 'It is live on the website.' : 'Saved as a draft (not visible on the website).'
      );
      resetForm();
      await fetchNews(true);
    } catch (error: any) {
      console.error('Error saving news:', error);
      // Don't leave an orphaned upload behind if the row could not be saved.
      if (uploadedPath) {
        await supabase.storage.from(BUCKET).remove([uploadedPath]);
      }
      const message = String(error?.message || '');
      errorToast(
        '❌ Could Not Save Article',
        message.includes('check constraint')
          ? `Title must be ${TITLE_MIN}–${TITLE_MAX} characters and the article ${CONTENT_MIN}–${CONTENT_MAX.toLocaleString()}.`
          : message || 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (item: NewsRow) => {
    const nextPublished = !item.is_published;
    const publishedAt = item.published_at ?? (nextPublished ? new Date().toISOString() : null);

    const { error } = await supabase
      .from('news')
      .update({ is_published: nextPublished, published_at: publishedAt })
      .eq('id', item.id);

    if (error) {
      console.error('Error updating news:', error);
      errorToast('❌ Update Failed', error.message);
      return;
    }

    setItems(prev =>
      prev.map(row =>
        row.id === item.id ? { ...row, is_published: nextPublished, published_at: publishedAt } : row
      )
    );
    successToast(
      nextPublished ? '✅ Published' : 'Unpublished',
      nextPublished ? 'The article is now live.' : 'The article is hidden from the website.'
    );
  };

  const deleteItem = async (item: NewsRow) => {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;

    const { error } = await supabase.from('news').delete().eq('id', item.id);
    if (error) {
      console.error('Error deleting news:', error);
      errorToast('❌ Delete Failed', error.message);
      return;
    }

    await removeStoredImage(item.image_url);
    setItems(prev => prev.filter(row => row.id !== item.id));
    if (editing?.id === item.id) resetForm();
    successToast('Article Deleted', 'The article has been removed.');
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="space-y-6">
      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center">
            {editing ? <Pencil className="w-5 h-5 mr-2 text-primary" /> : <Plus className="w-5 h-5 mr-2 text-primary" />}
            {editing ? 'Edit Article' : 'Write a News Article'}
          </CardTitle>
          <CardDescription>
            Published articles appear in the "Latest News" section of the home page (the three newest).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="news-title">Title</Label>
              <Input
                id="news-title"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={`Headline (${TITLE_MIN}-${TITLE_MAX} characters)`}
                maxLength={TITLE_MAX}
                className="bg-background/50 border-border"
              />
              <p className="text-xs text-muted-foreground">{title.length}/{TITLE_MAX} characters</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="news-content">Article</Label>
              <Textarea
                id="news-content"
                value={content}
                onChange={e => setContent(e.target.value)}
                placeholder={`Write the article (at least ${CONTENT_MIN} characters)`}
                rows={8}
                maxLength={CONTENT_MAX}
                className="bg-background/50 border-border"
              />
              <p className="text-xs text-muted-foreground">
                {content.trim().length.toLocaleString()}/{CONTENT_MAX.toLocaleString()} characters
                {content.trim().length > 0 && content.trim().length < CONTENT_MIN ? ` (minimum ${CONTENT_MIN})` : ''}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="news-image">Image (optional, JPG/PNG/WebP/GIF, up to 5 MB)</Label>
              {editing?.image_url && !removeImage && !file && (
                <div className="flex items-center gap-3">
                  <img src={editing.image_url} alt="" className="w-24 h-16 object-cover rounded-md border border-border" />
                  <Button type="button" variant="outline" size="sm" onClick={() => setRemoveImage(true)}>
                    <X className="w-3 h-3 mr-1" />
                    Remove image
                  </Button>
                </div>
              )}
              {removeImage && (
                <p className="text-sm text-muted-foreground">
                  The current image will be removed when you save.{' '}
                  <button type="button" className="underline" onClick={() => setRemoveImage(false)}>
                    Undo
                  </button>
                </p>
              )}
              <input
                key={fileInputKey}
                id="news-image"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="w-full p-2 border border-border rounded-md bg-background"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="font-medium">Publish on the website</p>
                <p className="text-sm text-muted-foreground">
                  {publish ? 'Visible to everyone as soon as you save.' : 'Saved as a draft; only admins can see it.'}
                </p>
              </div>
              <Switch checked={publish} onCheckedChange={setPublish} />
            </div>

            <div className="flex gap-3">
              <Button type="submit" disabled={saving} className="flex-1 bg-primary hover:bg-primary/90">
                {saving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    {editing ? 'Save Changes' : publish ? 'Publish Article' : 'Save Draft'}
                  </>
                )}
              </Button>
              {editing && (
                <Button type="button" variant="outline" onClick={resetForm} disabled={saving}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Newspaper className="w-5 h-5 mr-2 text-primary" />
              Articles
            </div>
            <Badge variant="outline">{items.length} loaded</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {listLoading && <p className="text-muted-foreground">Loading articles...</p>}

          {!listLoading && items.length === 0 && (
            <div className="text-center py-10">
              <Newspaper className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold text-lg mb-2">No articles yet</h3>
              <p className="text-muted-foreground">Write your first article above. The News section stays hidden on the website until one is published.</p>
            </div>
          )}

          {items.map(item => (
            <div key={item.id} className="flex flex-col sm:flex-row gap-4 rounded-lg border border-border/60 bg-background/40 p-4">
              {item.image_url && (
                <img src={item.image_url} alt="" className="w-full sm:w-36 h-24 object-cover rounded-md" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h4 className="font-semibold text-foreground break-words">{item.title}</h4>
                  <Badge
                    variant="secondary"
                    className={item.is_published ? 'bg-green-100 text-green-800 border-green-200' : 'bg-yellow-100 text-yellow-800 border-yellow-200'}
                  >
                    {item.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mb-2">
                  {item.is_published && item.published_at ? `Published ${formatDate(item.published_at)}` : `Created ${formatDate(item.created_at)}`}
                </p>
                <p className="text-sm text-muted-foreground line-clamp-2">{item.content}</p>
              </div>
              <div className="flex sm:flex-col gap-2 sm:justify-start">
                <Button size="sm" variant="outline" onClick={() => startEditing(item)} title="Edit">
                  <Pencil className="w-3 h-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => togglePublished(item)}
                  title={item.is_published ? 'Unpublish' : 'Publish'}
                >
                  {item.is_published ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => deleteItem(item)}
                  className="text-destructive hover:text-destructive"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
          ))}

          {hasMore && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => fetchNews(false, items.length)}>
                Load more articles
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
