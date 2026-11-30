export type AssignedCity = {
  _id: string;
  name: string;
  isActive: boolean;
};

export type ListAssignedCitiesResponse = {
  cities: AssignedCity[];
};
