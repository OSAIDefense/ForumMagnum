"use client";
import React, { useState } from 'react';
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
      slug
      karma
      createdAt
    }
  }
`);

const styles = defineStyles("UsersNameAutoComplete", (theme: ThemeType) => ({
  root: {
    '& input': {
      ...theme.typography.body2,
      backgroundColor: "transparent"
    },
    "& li": {
      listStyle: "none",
    },
    "& .react-autosuggest__suggestion--highlighted": {
      backgroundColor: theme.palette.panelBackground.darken05,
    },
    "& ul": {
      marginLeft: 0,
      paddingLeft: 0,
    },
  },
}));

/**
 * User picker backed by a Postgres name lookup, for when Elasticsearch is
 * off. Same props and suggestion rendering as the search-backed picker.
 */
const UsersNameAutoComplete = ({clickAction, label}: {
  clickAction: (id: string, result: SearchUser) => void;
  label?: string;
}) => {
  const classes = useStyles(styles);
  const [value, setValue] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const updateDebouncedQuery = useDebouncedCallback(setDebouncedQuery, {
    rateLimitMs: 250,
    callOnLeadingEdge: false,
    onUnmount: "cancelPending",
    allowExplicitCallAfterUnmount: false,
  });

  const trimmedQuery = debouncedQuery.trim();
  const { data } = useQuery(usersSearchByNameQuery, {
    variables: { query: trimmedQuery },
    skip: trimmedQuery.length < 2,
  });
  const suggestions = trimmedQuery.length < 2 ? [] : (data?.UsersSearchByName ?? []);
  type UserSuggestion = (typeof suggestions)[number];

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
      renderSuggestion={(user) => <UsersAutoCompleteHit document={user as unknown as SearchUser} />}
      inputProps={{
        placeholder: label || "Search for Users",
        value,
        onChange: (_event, { newValue }) => setValue(newValue),
      }}
      highlightFirstSuggestion
    />
  </div>;
};

export default UsersNameAutoComplete;
