export type AssignedPark = {
  _id: string;
  name: string;
  isActive: boolean;
  city: { _id: string; name: string };
};

export type ListAssignedParksResponse = {
  parks: AssignedPark[];
};
