package com.bhejafry.catalog

import groovy.transform.Immutable

@Immutable
class GameDef {
    String id
    String name
    Category category
    List<Skill> skills
    String description
    /** A "very good" score at level ~5; normalised scores use it (score / scoreScale * 800, capped at 1000). */
    int scoreScale
    /** Mind Kitchen tools with no score: never levelled, never in the Bheja Score. */
    boolean unscored

    /** Free for everyone, every day (Mind Kitchen and Brain Exercises). */
    boolean isAlwaysFree() { category in Category.calm() }
    boolean countsForScore() { !unscored && !(category in Category.calm()) }
}
