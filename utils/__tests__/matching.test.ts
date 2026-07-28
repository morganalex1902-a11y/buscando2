import {
  calculateAge,
  calculateDistance,
  checkGenderCompatibility,
  isProfileCompatible,
  type CurrentUserProfile,
  type BrowseProfile,
} from '../matching';

describe('Matching Utilities', () => {
  describe('calculateAge', () => {
    it('should calculate age correctly from YYYY-MM-DD format', () => {
      const today = new Date();
      const birthYear = today.getFullYear() - 25;
      const birthday = `${birthYear}-01-15`;
      const age = calculateAge(birthday);
      expect(age).toBe(25);
    });

    it('should calculate age correctly from MM/DD/YYYY format', () => {
      const today = new Date();
      const birthYear = today.getFullYear() - 30;
      const birthday = `01/15/${birthYear}`;
      const age = calculateAge(birthday);
      expect(age).toBe(30);
    });

    it('should return 0 for invalid birthday', () => {
      expect(calculateAge('')).toBe(0);
      expect(calculateAge('invalid')).toBe(0);
    });
  });

  describe('calculateDistance', () => {
    it('should calculate distance between two coordinates correctly', () => {
      // San Francisco to Los Angeles (approximately 559 km)
      const distance = calculateDistance(37.7749, -122.4194, 34.0522, -118.2437);
      expect(distance).toBeGreaterThan(550);
      expect(distance).toBeLessThan(570);
    });

    it('should return 0 for same coordinates', () => {
      const distance = calculateDistance(37.7749, -122.4194, 37.7749, -122.4194);
      expect(distance).toBeLessThan(0.1);
    });
  });

  describe('checkGenderCompatibility', () => {
    it('should match heterosexual man with woman', () => {
      const result = checkGenderCompatibility('man', 'woman', 'woman', 'man');
      expect(result).toBe(true);
    });

    it('should not match heterosexual man with another man', () => {
      const result = checkGenderCompatibility('man', 'woman', 'man', 'woman');
      expect(result).toBe(false);
    });

    it('should match bi person with any gender', () => {
      const result1 = checkGenderCompatibility('man', 'both', 'woman', 'both');
      const result2 = checkGenderCompatibility('man', 'both', 'man', 'both');
      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });

    it('should handle case-insensitive matching', () => {
      const result = checkGenderCompatibility('Man', 'Woman', 'Woman', 'Man');
      expect(result).toBe(true);
    });

    it('should return true if data is missing', () => {
      const result = checkGenderCompatibility('', '', 'woman', 'man');
      expect(result).toBe(true);
    });
  });

  describe('isProfileCompatible', () => {
    const currentUser: CurrentUserProfile = {
      id: 'user1',
      gender: 'man',
      looking_for: 'woman',
      latitude: 37.7749,
      longitude: -122.4194,
      birthday: '1995-01-15',
      preferences: {
        ageMin: 21,
        ageMax: 35,
        distanceRadius: 50,
      },
    };

    it('should return true for compatible profile', () => {
      const profile: BrowseProfile = {
        id: 'user2',
        full_name: 'Jane Doe',
        gender: 'woman',
        looking_for: 'man',
        birthday: '1998-05-20',
        latitude: 37.7849,
        longitude: -122.4094,
      };
      expect(isProfileCompatible(currentUser, profile)).toBe(true);
    });

    it('should return false if user is looking at their own profile', () => {
      const profile: BrowseProfile = {
        id: 'user1',
        full_name: 'John Doe',
        gender: 'man',
        looking_for: 'woman',
        birthday: '1995-01-15',
        latitude: 37.7749,
        longitude: -122.4194,
      };
      expect(isProfileCompatible(currentUser, profile)).toBe(false);
    });

    it('should return false if gender is not compatible', () => {
      const profile: BrowseProfile = {
        id: 'user3',
        full_name: 'John Smith',
        gender: 'man',
        looking_for: 'woman',
        birthday: '1998-05-20',
        latitude: 37.7849,
        longitude: -122.4094,
      };
      expect(isProfileCompatible(currentUser, profile)).toBe(false);
    });

    it('should return false if age is outside preference range', () => {
      const profile: BrowseProfile = {
        id: 'user4',
        full_name: 'Jane Old',
        gender: 'woman',
        looking_for: 'man',
        birthday: '1985-01-15', // 39 years old
        latitude: 37.7849,
        longitude: -122.4094,
      };
      expect(isProfileCompatible(currentUser, profile)).toBe(false);
    });

    it('should return false if distance is too far', () => {
      const profile: BrowseProfile = {
        id: 'user5',
        full_name: 'Jane Far',
        gender: 'woman',
        looking_for: 'man',
        birthday: '1998-05-20',
        latitude: 34.0522, // Los Angeles
        longitude: -118.2437,
      };
      expect(isProfileCompatible(currentUser, profile)).toBe(false);
    });

    it('should return true if distance data is missing', () => {
      const profile: BrowseProfile = {
        id: 'user6',
        full_name: 'Jane Unknown',
        gender: 'woman',
        looking_for: 'man',
        birthday: '1998-05-20',
        // No latitude/longitude
      };
      expect(isProfileCompatible(currentUser, profile)).toBe(true);
    });
  });
});
