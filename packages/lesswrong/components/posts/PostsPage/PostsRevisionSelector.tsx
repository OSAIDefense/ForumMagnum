import React, { useState, useCallback } from 'react'
import HistoryIcon from '@/lib/vendor/@material-ui/icons/src/History';
import { Menu } from '@/components/widgets/Menu';
import { formatDate } from '@/lib/utils/dates';
import { formatRelative } from '@/lib/utils/timeFormat';
import { useCurrentTime } from '@/lib/utils/TimeProvider';
import { useTimezone } from '@/components/common/withTimezone';
import { TooltipSpan } from '@/components/common/FMTooltip';
import PostsRevisionsList from "./PostsRevisionsList";
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';

const styles = defineStyles("PostsRevisionSelector", (theme: ThemeType) => ({
  icon: {
    verticalAlign: 'text-top',
    fontSize: 'inherit',
    marginRight: 4,
    position: 'relative',
    top: 3
  },
  button: {
    cursor: 'pointer'
  }
}))

const PostsRevisionSelector = ({ post, format }: {
  post: PostsBase,
  format: string,
}) => {
  const classes = useStyles(styles);
  const { timezone } = useTimezone();
  const now = useCurrentTime();
  const [anchorEl, setAnchorEl] = useState<HTMLElement|null>(null);
  
  const openMenu = useCallback((event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget)
  }, [setAnchorEl]);
  const closeMenu = useCallback(() => {
    setAnchorEl(null);
  }, [setAnchorEl]);
  const tooltip = anchorEl ? null : <span>
    This post has major past revisions. Click to view. <br/>
    <em>Originally published: {formatDate(post.postedAt, "LLL z", timezone)}</em>
  </span>
  return <React.Fragment>
    <TooltipSpan title={tooltip}>
      <span onClick={openMenu} className={classes.button}>
        <HistoryIcon className={classes.icon}/>
        <span>{ format ? 
          formatDate(post.postedAt, format, timezone) :
          formatRelative(post.postedAt, now)
        }</span>
      </span>
    </TooltipSpan>
    <Menu
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={closeMenu}
    >
      <PostsRevisionsList post={post}/>
    </Menu>
  </React.Fragment>
}

export default PostsRevisionSelector;


