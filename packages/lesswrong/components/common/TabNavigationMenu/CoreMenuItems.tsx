import React from 'react';
import { getAllTagsPath } from '@/lib/pathConstants';
import { siteNameWithArticleSetting } from '@/lib/instanceSettings';
import { useForumType } from '@/components/hooks/useForumType';
import { useWikiLabels } from '@/components/hooks/useWikiLabels';

import { homeIcon } from '../../osai/homeIcon';
import { conceptsIcon } from '../../icons/conceptsIcon';
import { allPostsIcon } from '../../icons/allPostsIcon';
import { BookIcon } from '../../icons/bookIcon';
import { AboutQuestionIcon } from '../../icons/aboutQuestionIcon';

import TabNavigationItem from './TabNavigationItem';
import ForumIcon from '../ForumIcon';
import { useOsaiChatSignIn } from '../../osai/OsaiChatSignIn';

// The navigation for a site with lessWrongCommunityContent off: only pages
// that hold the site's own content.
const CoreMenuItems = () => {
  const { forumType } = useForumType();
  const wiki = useWikiLabels();
  const chatSignIn = useOsaiChatSignIn();
  return <>
    <TabNavigationItem
      id="home"
      title="Home"
      link="/"
      icon={homeIcon}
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
      title={wiki.section}
      link={getAllTagsPath()}
      icon={conceptsIcon}
      tooltip={`Reference pages written by the ${siteNameWithArticleSetting.get(forumType)} community`}
    />
    <TabNavigationItem
      id="library"
      title="Library"
      link="/library"
      icon={<BookIcon />}
    />
    <TabNavigationItem
      id="about"
      title="About"
      link="/about"
      icon={<AboutQuestionIcon />}
    />
    <TabNavigationItem
      subItem
      id="faq"
      title="FAQ"
      link="/faq"
    />
    {chatSignIn && <TabNavigationItem
      id="osaiWebsite"
      title="Website"
      link={chatSignIn.websiteUrl}
      icon={homeIcon}
    />}
    {chatSignIn && <TabNavigationItem
      id="osaiChat"
      title="Mattermost"
      link={`${chatSignIn.chatUrl}/`}
      icon={<ForumIcon icon="ChatBubbleLeftRight" />}
    />}
    {chatSignIn?.rocketUrl && <TabNavigationItem
      id="osaiRocket"
      title="Rocket.Chat"
      link={`${chatSignIn.rocketUrl}/`}
      icon={<ForumIcon icon="Comment" />}
    />}
  </>;
};

export default CoreMenuItems;
