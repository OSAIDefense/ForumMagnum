"use client";
import React, { useRef, useState } from 'react';
import Autosuggest, { OnSuggestionSelected } from 'react-autosuggest';
import { gql } from '@/lib/generated/gql-codegen';
import { useQuery } from '@/lib/crud/useQuery';
import { useDebouncedCallback } from '@/components/hooks/useDebouncedCallback';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import UsersAutoCompleteHit from "./UsersAutoCompleteHit";
import UsersSearchInput from "./UsersSearchInput";

const usersSearchByNameQuery = gql(`
  query UsersSearchByName($query: String!) {
    UsersSearchByName(query: $query) {
      _id
      displayName
      username
      slug
      profileImageId
      karma
      createdAt
    }
  }
`);

const MIN_QUERY_LENGTH = 2;

const styles = defineStyles("UsersNameAutoComplete", (theme: ThemeType) => {
  const dropdown = {
    position: "absolute" as const,
    top: "calc(100% + 4px)",
    left: 0,
    zIndex: theme.zIndexes.searchResults,
    minWidth: 260,
    width: "100%",
    backgroundColor: theme.palette.panelBackground.default,
    border: theme.palette.border.faint,
    borderRadius: 8,
    boxShadow: theme.palette.boxShadow.notificationsDrawer,
    overflow: "hidden",
  };
  return {
    root: {
      position: "relative",
      '& input': {
        ...theme.typography.body2,
        backgroundColor: "transparent",
      },
      "& .react-autosuggest__suggestions-container--open": {
        ...dropdown,
        padding: "4px 0",
      },
      "& .react-autosuggest__suggestions-list": {
        margin: 0,
        padding: 0,
      },
      "& li": {
        listStyle: "none",
      },
      "& .react-autosuggest__suggestion--highlighted": {
        backgroundColor: theme.palette.panelBackground.darken05,
      },
    },
    status: {
      ...dropdown,
      padding: "9px 12px",
      fontFamily: theme.typography.fontFamily,
      fontSize: 13,
      color: theme.palette.text.dim,
    },
  };
});

/**
 * User picker backed by a Postgres name lookup, for when Elasticsearch is
 * off. Same props and suggestion rows as the search-backed picker.
 */
const UsersNameAutoComplete = ({clickAction, label, excludeUserIds}: {
  clickAction: (id: string, result: SearchUser) => void;
  label?: string;
  excludeUserIds?: readonly string[];
}) => {
  const classes = useStyles(styles);
  const [value, setValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const updateDebouncedQuery = useDebouncedCallback(setDebouncedQuery, {
    rateLimitMs: 250,
    callOnLeadingEdge: false,
    onUnmount: "cancelPending",
    allowExplicitCallAfterUnmount: false,
  });

  const trimmedQuery = debouncedQuery.trim();
  const isActive = trimmedQuery.length >= MIN_QUERY_LENGTH;
  const { data, loading } = useQuery(usersSearchByNameQuery, {
    variables: { query: trimmedQuery },
    skip: !isActive,
  });
  // Keep the last results on screen while the next lookup loads, so the
  // list doesn't flicker to "Searching…" on every keystroke
  const lastResults = useRef<NonNullable<typeof data>["UsersSearchByName"]>([]);
  if (data?.UsersSearchByName) {
    lastResults.current = data.UsersSearchByName;
  }
  const results = isActive ? (data?.UsersSearchByName ?? lastResults.current) : [];
  const suggestions = results.filter((user) => !excludeUserIds?.includes(user._id));
  type UserSuggestion = (typeof suggestions)[number];

  let statusMessage: string | null = null;
  if (isFocused && isActive && value.trim().length >= MIN_QUERY_LENGTH && suggestions.length === 0) {
    statusMessage = loading ? "Searching…" : "No users found";
  }

  const onSuggestionSelected: OnSuggestionSelected<UserSuggestion> = (event, { suggestion }) => {
    event.preventDefault();
    event.stopPropagation();
    // Callers of the user pickers read only these fields of the search result
    clickAction(suggestion._id, suggestion as unknown as SearchUser);
    setValue("");
    setDebouncedQuery("");
  };

  return <div className={classes.root}>
    <Autosuggest
      suggestions={suggestions}
      onSuggestionSelected={onSuggestionSelected}
      onSuggestionsFetchRequested={({ value: newValue }) => updateDebouncedQuery(newValue)}
      onSuggestionsClearRequested={() => setDebouncedQuery("")}
      getSuggestionValue={(user) => user.displayName ?? ""}
      renderInputComponent={({key, ...otherProps}: any) => <UsersSearchInput key={key || "users-search-input"} inputProps={otherProps} />}
      renderSuggestion={(user) => <UsersAutoCompleteHit document={user} />}
      inputProps={{
        placeholder: label || "Search for users",
        value,
        onChange: (_event, { newValue }) => setValue(newValue),
        onFocus: () => setIsFocused(true),
        onBlur: () => setIsFocused(false),
        // Enter picks the highlighted user; it must never submit the
        // surrounding form (eg the post editor)
        onKeyDown: (event) => {
          if (event.key === "Enter") event.preventDefault();
        },
      }}
      highlightFirstSuggestion
    />
    {statusMessage && <div className={classes.status}>{statusMessage}</div>}
  </div>;
};

export default UsersNameAutoComplete;
