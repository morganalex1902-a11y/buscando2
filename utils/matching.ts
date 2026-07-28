/**
 * Calculate age from birthday string
 * @param birthday - Birthday in format YYYY-MM-DD or MM/DD/YYYY
 * @returns Age in years
 */
export const calculateAge = (birthday: string): number => {
  if (!birthday) return 0;
  
  let birthDate: Date;
  
  // Handle both YYYY-MM-DD and MM/DD/YYYY formats
  if (birthday.includes('-')) {
    birthDate = new Date(birthday);
  } else if (birthday.includes('/')) {
    const [month, day, year] = birthday.split('/');
    birthDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  } else {
    return 0;
  }
  
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
};

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param lat1 - Latitude of first point
 * @param lon1 - Longitude of first point
 * @param lat2 - Latitude of second point
 * @param lon2 - Longitude of second point
 * @returns Distance in kilometers
 */
export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Convert degrees to radians
 */
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/**
 * Check if two users are compatible based on gender and looking for
 * @param userGender - Current user's gender
 * @param userLookingFor - Current user's looking for preference
 * @param profileGender - Target profile's gender
 * @param profileLookingFor - Target profile's looking for preference
 * @returns true if compatible
 */
export const checkGenderCompatibility = (
  userGender: string,
  userLookingFor: string,
  profileGender: string,
  profileLookingFor: string
): boolean => {
  if (!userGender || !profileGender || !userLookingFor || !profileLookingFor) {
    return true; // If data is missing, allow the match
  }

  // Normalize inputs to lowercase for case-insensitive comparison
  const uGender = userGender.toLowerCase();
  const uLooking = userLookingFor.toLowerCase();
  const pGender = profileGender.toLowerCase();
  const pLooking = profileLookingFor.toLowerCase();

  // Check if user is looking for the profile's gender
  const userLooksForProfile =
    uLooking.includes(pGender) || uLooking.includes('both') || uLooking.includes('everyone');

  // Check if profile is looking for the user's gender
  const profileLooksForUser =
    pLooking.includes(uGender) || pLooking.includes('both') || pLooking.includes('everyone');

  // Both must be looking for each other
  return userLooksForProfile && profileLooksForUser;
};

/**
 * Interface for current user's profile data
 */
export interface CurrentUserProfile {
  id: string;
  gender: string;
  looking_for: string;
  latitude: number;
  longitude: number;
  birthday: string;
  religion?: string;
  want_kids?: string;
  about_prompts?: {
    prompt1?: string;
    prompt2?: string;
    prompt3?: string;
    prompt4?: string;
  };
  preferences?: {
    ageMin: number;
    ageMax: number;
    distanceRadius: number;
    religion?: string;
    wantKids?: string;
  };
}

/**
 * Interface for browseable profile data
 */
export interface BrowseProfile {
  id: string;
  full_name: string;
  age?: number;
  gender: string;
  looking_for: string;
  latitude?: number;
  longitude?: number;
  birthday: string;
  location?: string;
  photos?: any[];
  avatar_url?: string;
  religion?: string;
  want_kids?: string;
  about_prompts?: {
    prompt1?: string;
    prompt2?: string;
    prompt3?: string;
    prompt4?: string;
  };
}

/**
 * Calculate text similarity between two strings (0-100)
 * Uses keyword matching and basic similarity scoring
 */
const calculateTextSimilarity = (text1: string, text2: string): number => {
  if (!text1 || !text2) return 0;

  const t1 = text1.toLowerCase();
  const t2 = text2.toLowerCase();

  // Exact match
  if (t1 === t2) return 100;

  // Extract keywords (words of 3+ characters)
  const getKeywords = (text: string): Set<string> => {
    return new Set(
      text
        .split(/\s+/)
        .map(word => word.replace(/[^\w]/g, '').toLowerCase())
        .filter(word => word.length >= 3)
    );
  };

  const keywords1 = getKeywords(t1);
  const keywords2 = getKeywords(t2);

  if (keywords1.size === 0 || keywords2.size === 0) return 0;

  // Calculate Jaccard similarity
  const intersection = new Set([...keywords1].filter(x => keywords2.has(x)));
  const union = new Set([...keywords1, ...keywords2]);

  return Math.round((intersection.size / union.size) * 100);
};

/**
 * Calculate overall compatibility percentage between two profiles
 * Based on multiple factors: orientation, age, distance, religion, kids, interests
 */
export const calculateCompatibilityPercentage = (
  currentUser: CurrentUserProfile,
  profile: BrowseProfile
): number => {
  // Start with 0 points
  let score = 0;
  const weights = {
    orientation: 25, // Most important
    age: 20,
    distance: 20,
    religion: 15,
    wantKids: 10,
    interests: 10, // Text matching on aboutPrompts
  };
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);

  // 1. ORIENTATION COMPATIBILITY (Required - dealbreaker)
  const orientationCompatible = checkGenderCompatibility(
    currentUser.gender,
    currentUser.looking_for,
    profile.gender,
    profile.looking_for
  );

  if (!orientationCompatible) {
    return 0; // Incompatible orientation = 0%
  }
  score += weights.orientation;

  // 2. AGE COMPATIBILITY
  const profileAge = calculateAge(profile.birthday);
  const userAge = calculateAge(currentUser.birthday);

  if (currentUser.preferences) {
    // Check if profile is within user's age range
    if (profileAge >= currentUser.preferences.ageMin && profileAge <= currentUser.preferences.ageMax) {
      score += weights.age;
    } else {
      // Give partial score based on how close they are
      const ageGapMin = Math.abs(profileAge - currentUser.preferences.ageMin);
      const ageGapMax = Math.abs(profileAge - currentUser.preferences.ageMax);
      const minGap = Math.min(ageGapMin, ageGapMax);

      // Lose points for being outside range (1 point per year, max weight)
      const ageScore = Math.max(0, weights.age - minGap * 2);
      score += ageScore;
    }
  } else {
    // No preferences set, give full score if reasonable age gap (within 10 years)
    const ageGap = Math.abs(userAge - profileAge);
    if (ageGap <= 10) {
      score += weights.age;
    } else {
      score += Math.max(0, weights.age - (ageGap - 10));
    }
  }

  // 3. DISTANCE COMPATIBILITY
  if (
    currentUser.latitude &&
    currentUser.longitude &&
    profile.latitude &&
    profile.longitude
  ) {
    const distance = calculateDistance(
      currentUser.latitude,
      currentUser.longitude,
      profile.latitude,
      profile.longitude
    );

    const maxDistance = currentUser.preferences?.distanceRadius || 100;

    if (distance <= maxDistance) {
      // Full score if within range
      // But closer is better
      const proximityBonus = Math.max(0, (1 - distance / maxDistance) * weights.distance);
      score += proximityBonus;
    } else {
      // Outside range gets 0 distance points (but still can match on other factors)
      // Actually, we should probably filter these out
      score += 0;
    }
  } else {
    // No location data, give partial credit
    score += weights.distance * 0.5;
  }

  // 4. RELIGION COMPATIBILITY
  if (currentUser.religion && profile.religion) {
    const userReligion = currentUser.religion.toLowerCase().trim();
    const profileReligion = profile.religion.toLowerCase().trim();

    if (
      userReligion === profileReligion ||
      userReligion.includes(profileReligion) ||
      profileReligion.includes(userReligion)
    ) {
      score += weights.religion;
    } else {
      // Different religions but might be compatible if flexible
      // Give 30% of religion weight
      score += weights.religion * 0.3;
    }
  } else if (currentUser.religion || profile.religion) {
    // One has religion preference, other doesn't
    score += weights.religion * 0.5;
  } else {
    // Neither has specified religion
    score += weights.religion;
  }

  // 5. WANT KIDS COMPATIBILITY
  if (currentUser.want_kids && profile.want_kids) {
    const userKids = currentUser.want_kids.toLowerCase().trim();
    const profileKids = profile.want_kids.toLowerCase().trim();

    // Direct match
    if (userKids === profileKids) {
      score += weights.wantKids;
    } else {
      // Check if compatible (e.g., "yes" matches "yes soon" or "maybe")
      const userWantsSoon = userKids.includes('yes') || userKids.includes('soon');
      const profileWantsSoon = profileKids.includes('yes') || profileKids.includes('soon');

      const userWantsNo = userKids.includes('no') || userKids.includes('doesn');
      const profileWantsNo = profileKids.includes('no') || profileKids.includes('doesn');

      const userMaybe = userKids.includes('maybe') || userKids.includes('uncertain');
      const profileMaybe = profileKids.includes('maybe') || profileKids.includes('uncertain');

      // Penalize if one wants and other doesn't
      if ((userWantsSoon && profileWantsNo) || (userWantsNo && profileWantsSoon)) {
        score += 0;
      } else {
        score += weights.wantKids * 0.7;
      }
    }
  } else if (currentUser.want_kids || profile.want_kids) {
    score += weights.wantKids * 0.5;
  } else {
    score += weights.wantKids;
  }

  // 6. INTERESTS/PROMPTS TEXT MATCHING
  const userPrompts = [
    currentUser.about_prompts?.prompt1 || '',
    currentUser.about_prompts?.prompt2 || '',
    currentUser.about_prompts?.prompt3 || '',
    currentUser.about_prompts?.prompt4 || '',
  ].filter(p => p.length > 0);

  const profilePrompts = [
    profile.about_prompts?.prompt1 || '',
    profile.about_prompts?.prompt2 || '',
    profile.about_prompts?.prompt3 || '',
    profile.about_prompts?.prompt4 || '',
  ].filter(p => p.length > 0);

  if (userPrompts.length > 0 && profilePrompts.length > 0) {
    // Calculate average similarity across all prompt combinations
    let totalSimilarity = 0;
    let comparisons = 0;

    for (const userPrompt of userPrompts) {
      for (const profilePrompt of profilePrompts) {
        totalSimilarity += calculateTextSimilarity(userPrompt, profilePrompt);
        comparisons++;
      }
    }

    const avgSimilarity = comparisons > 0 ? totalSimilarity / comparisons : 0;
    // Weight the text similarity (50% to 100% of the interests weight based on match)
    const interestsScore = (avgSimilarity / 100) * weights.interests;
    score += interestsScore;
  } else if (userPrompts.length > 0 || profilePrompts.length > 0) {
    // One has prompts, other doesn't
    score += weights.interests * 0.5;
  } else {
    // Neither has prompts filled
    score += weights.interests * 0.5;
  }

  // Calculate final percentage
  const percentage = Math.round((score / totalWeight) * 100);
  return Math.max(0, Math.min(100, percentage)); // Ensure 0-100
};

/**
 * Check if a profile matches the current user's criteria
 */
export const isProfileCompatible = (
  currentUser: CurrentUserProfile,
  profile: BrowseProfile
): boolean => {
  // Gender/orientation compatibility (required)
  if (
    !checkGenderCompatibility(
      currentUser.gender,
      currentUser.looking_for,
      profile.gender,
      profile.looking_for
    )
  ) {
    return false;
  }

  // Don't show the user their own profile
  if (currentUser.id === profile.id) {
    return false;
  }

  // Age compatibility (if preferences set)
  if (currentUser.preferences) {
    const profileAge = calculateAge(profile.birthday);
    // Allow some flexibility - don't filter out, just score lower
    const maxAgeGap = 5; // Allow up to 5 years outside preference range
    const tooYoung = profileAge < currentUser.preferences.ageMin - maxAgeGap;
    const tooOld = profileAge > currentUser.preferences.ageMax + maxAgeGap;

    if (tooYoung || tooOld) {
      return false;
    }
  }

  // Distance compatibility (hard filter)
  if (
    currentUser.preferences?.distanceRadius &&
    currentUser.latitude &&
    currentUser.longitude &&
    profile.latitude &&
    profile.longitude
  ) {
    const distance = calculateDistance(
      currentUser.latitude,
      currentUser.longitude,
      profile.latitude,
      profile.longitude
    );

    // Add 10% buffer to distance radius before filtering
    const maxDistance = currentUser.preferences.distanceRadius * 1.1;
    if (distance > maxDistance) {
      return false;
    }
  }

  return true;
};
