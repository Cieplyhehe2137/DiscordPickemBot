// maps/dropdownMap.js
module.exports = {
  // Swissa tu nie ma celowo. Jego formularze doklejaja etap po dwukropku
  // (`swiss_3_0:stage2`, `confirm_swiss:stage2`), wiec lapia je klucze bez
  // etapu w selectMap i buttonMap. Wczesniejsze klucze z etapem w nazwie
  // (`swiss_3_0_stage1`) nie mialy jak sie wykonac i zostaly usuniete.

  // Playoffs prediction
  playoffs_semifinalists: "submitPlayoffsDropdown",
  playoffs_finalists: "submitPlayoffsDropdown",
  playoffs_winner: "submitPlayoffsDropdown",
  playoffs_third_place: "submitPlayoffsDropdown",
  confirm_playoffs: "submitPlayoffsDropdown", // ← DODAJ TO!

  results_playoffs_semifinalists: "submitPlayoffsResultsDropdown",
  results_playoffs_finalists: "submitPlayoffsResultsDropdown",
  results_playoffs_winner: "submitPlayoffsResultsDropdown",
  results_playoffs_third_place_winner: "submitPlayoffsResultsDropdown",

  // Double Elim prediction
  doubleelim_upper_final_a: "submitDoubleElimDropdown",
  doubleelim_lower_final_a: "submitDoubleElimDropdown",
  doubleelim_upper_final_b: "submitDoubleElimDropdown",
  doubleelim_lower_final_b: "submitDoubleElimDropdown",
  confirm_doubleelim: "submitDoubleElimDropdown",

  official_doubleelim_upper_final_a: "submitDoubleElimResultsDropdown",
  official_doubleelim_lower_final_a: "submitDoubleElimResultsDropdown",
  official_doubleelim_upper_final_b: "submitDoubleElimResultsDropdown",
  official_doubleelim_lower_final_b: "submitDoubleElimResultsDropdown",
  confirm_official_doubleelim: "submitDoubleElimResultsDropdown",
  open_doubleelim_results: "openDoubleElimResultsDropdown",

  // Play-In
  confirm_playin: "submitPlayinDropdown",
  official_playin_teams: "submitPlayinResultsDropdown",
  confirm_playin_results: "submitPlayinResultsDropdown",

  // MATCHES
  match_admin_phase_select: "matchAdminPhaseSelect",
  match_admin_match_select: "matchAdminMatchSelect",
  match_admin_result_select: "matchAdminResultSelect",
};
