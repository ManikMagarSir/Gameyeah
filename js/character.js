export class Character {
  constructor(config) {
    this.name = config.name;
    this.description = config.description;

    this.hp = config.hp;
    this.speed = config.speed;
    this.jumpVelocity = config.jumpVelocity;
    this.attackDamage = config.attackDamage;
    this.attackRange = config.attackRange;
    this.attackSpeed = config.attackSpeed;
    this.specialDamage = config.specialDamage;
    this.superDamagePerBar = config.superDamagePerBar;
    this.specialCooldown = config.specialCooldown;

    this.bodyWidth = config.bodyWidth;
    this.bodyHeight = config.bodyHeight;
    this.legColor = config.legColor;
    this.bodyColor = config.bodyColor;
    this.skinColor = config.skinColor;
    this.hairColor = config.hairColor;
    this.weaponColor = config.weaponColor;
    this.accentColor = config.accentColor;

    this.specialName = config.specialName;
    this.specialDesc = config.specialDesc;
    this.superName = config.superName;
    this.superDesc = config.superDesc;

    this.tags = config.tags || [];

    this.renderWeapon = config.renderWeapon;
    this.renderSpecialEffect = config.renderSpecialEffect;
    this.renderSuperEffect = config.renderSuperEffect;
    this.renderAttackEffect = config.renderAttackEffect;
    this.renderShield = config.renderShield;
    this.getWeaponAngle = config.getWeaponAngle;
    this.getWeaponPos = config.getWeaponPos;
  }
}
