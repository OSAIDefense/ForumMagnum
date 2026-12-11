import React from 'react';
import { getAllTagsPath } from '@/lib/pathConstants';
import { siteNameWithArticleSetting } from '@/lib/instanceSettings';
import { useForumType } from '@/components/hooks/useForumType';

import { compassIcon } from '../../icons/compassIcon';
import { conceptsIcon } from '../../icons/conceptsIcon';
import { allPostsIcon } from '../../icons/allPostsIcon';

import TabNavigationItem from './TabNavigationItem';

// The navigation for a site with lessWrongCommunityContent off: only pages
// that hold the site's own content.
const CoreMenuItems = () => {
  const { forumType } = useForumType();
  return <>
    <TabNavigationItem
      id="home"
      title="Home"
      link="/"
      icon={compassIcon}
      tooltip="Latest posts, comments and curated content."
    />
    <TabNavigationItem
      id="allPosts"
      title="All Posts"
      link="/allPosts"
      icon={allPostsIcon}
      tooltip="See all posts, filtered and sorted however you like."
    />
    <TabNavigationItem
      id="concepts"
      title="Concepts"
      link={getAllTagsPath()}
      icon={conceptsIcon}
      tooltip={`Get an overview over all the concepts used on ${siteNameWithArticleSetting.get(forumType)}`}
    />
  </>;
};

export default CoreMenuItems;
