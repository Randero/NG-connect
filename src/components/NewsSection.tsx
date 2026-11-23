import React, { useState, useEffect } from 'react';
import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Newspaper, Calendar, ArrowRight, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';

const PREVIEW_LENGTH = 140;

const NewsSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const [news, setNews] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchNews();
  }, []);

  const fetchNews = async () => {
    try {
      const { data, error } = await supabase
        .from('news')
        .select('*')
        .eq('is_published', true)
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .limit(3);

      if (error) {
        console.error('Error fetching news:', error);
        return;
      }

      setNews(data || []);
    } catch (error) {
      console.error('Error fetching news:', error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Only real, published news is shown. With nothing published, the section stays hidden
  // rather than displaying placeholder stories.
  if (news.length === 0) {
    return null;
  }

  return (
    <section id="news" className="py-20 bg-gradient-to-br from-gray-50 via-white to-blue-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 50 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={isInView ? { opacity: 1, scale: 1 } : {}}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-purple-100 to-blue-100 text-purple-600 rounded-full font-semibold mb-6"
          >
            <Newspaper className="w-5 h-5 mr-2" />
            Latest News
          </motion.div>

          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
            Stay Updated
          </h2>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Get the latest updates on our campaign progress, events, and policy announcements
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {news.map((article, index) => {
            const isExpanded = expandedId === article.id;
            const canExpand = (article.content?.length ?? 0) > PREVIEW_LENGTH;

            return (
              <motion.div
                key={article.id}
                initial={{ opacity: 0, y: 50 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.4 + index * 0.1, duration: 0.6 }}
              >
                <Card className="h-full shadow-lg hover:shadow-2xl transition-shadow duration-300 border-0 overflow-hidden group">
                  {article.image_url && (
                    <div className="aspect-video relative overflow-hidden">
                      <img
                        src={article.image_url}
                        alt={article.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                    </div>
                  )}

                  <CardHeader className="pb-4">
                    <div className="flex items-center text-sm text-gray-500 mb-2">
                      <Calendar className="w-4 h-4 mr-2" />
                      {formatDate(article.published_at || article.created_at)}
                    </div>
                    <CardTitle className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
                      {article.title}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="pt-0">
                    <CardDescription
                      className={`text-gray-600 mb-4 whitespace-pre-line ${isExpanded ? '' : 'line-clamp-3'}`}
                    >
                      {article.content}
                    </CardDescription>

                    {canExpand && (
                      <Button
                        variant="ghost"
                        onClick={() => setExpandedId(isExpanded ? null : article.id)}
                        className="p-0 h-auto text-blue-600 hover:text-blue-700 font-semibold"
                      >
                        {isExpanded ? 'Show Less' : 'Read More'}
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 ml-2" />
                        ) : (
                          <ArrowRight className="w-4 h-4 ml-2" />
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default NewsSection;
