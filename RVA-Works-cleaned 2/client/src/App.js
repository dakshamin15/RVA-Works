import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import BusinessPage from "./businessPage";
import SponsorPage from "./sponsorPage";
import FilteredCompaniesPage from "./filteredCompaniesPage";

function App() {
  return (
    <Router>
      <Routes>
        {/* Set SponsorPage as the homepage */}
        <Route path="/" element={<SponsorPage />} />
        <Route path="/business" element={<BusinessPage />} />
        <Route path="/filtered-companies" element={<FilteredCompaniesPage />} />
      </Routes>
    </Router>
  );
}

export default App;
