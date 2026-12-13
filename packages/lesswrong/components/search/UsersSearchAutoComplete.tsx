import React from 'react';
import { getSearchIndexName, isSearchEnabled } from '../../lib/search/searchUtil';
import SearchAutoComplete from "./SearchAutoComplete";
import UsersAutoCompleteHit from "./UsersAutoCompleteHit";
import UsersSearchInput from "./UsersSearchInput";
import UsersNameAutoComplete from "./UsersNameAutoComplete";

const UsersSearchAutoComplete = ({clickAction, label, facetFilters, excludeUserIds}: {
  clickAction: (id: string, result: SearchUser) => void;
  label?: string;
  facetFilters?: Record<string, boolean>;
  /** Users already picked, left out of the suggestions (name lookup only) */
  excludeUserIds?: readonly string[];
}) => {
  if (!isSearchEnabled()) {
    return <UsersNameAutoComplete clickAction={clickAction} label={label} excludeUserIds={excludeUserIds} />;
  }
  return <SearchAutoComplete
    indexName={getSearchIndexName("Users")}
    resultType="Users"
    clickAction={clickAction}
    renderSuggestion={(hit: any) => <UsersAutoCompleteHit key={hit._id} document={hit} />}
    renderInputComponent={({key, ...otherProps}: any) => <UsersSearchInput key={key || "users-search-input"} inputProps={otherProps} />}
    placeholder={label || "Search for Users"}
    noSearchPlaceholder='User ID'
    facetFilters={facetFilters}
  />
}

export default UsersSearchAutoComplete;
