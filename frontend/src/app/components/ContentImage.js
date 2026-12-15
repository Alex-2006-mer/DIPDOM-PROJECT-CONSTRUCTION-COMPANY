'use client';

import { useState } from 'react';
import { imageUrl } from '../../lib/images';
import styles from './cards.module.css';

export default function ContentImage({ src, alt }) {
  const [failed, setFailed] = useState(null);
  const url = imageUrl(src);
  if (!url || failed === url || /^https?:\/\/placehold\.co(\/|$)/i.test(url)) {
    return <div className={styles.photo}>Фото недоступно</div>;
  }
  return <img className={styles.photo} src={url} alt={alt} loading="lazy"
    onError={() => setFailed(url)} />;
}
